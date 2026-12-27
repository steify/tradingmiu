/* Painel admin (só role=admin): usuários + downloads (Android, Windows, macOS…). */
(function () {
  function admin() {
    return window.tmAuth && typeof tmAuth.isAdmin === "function" && tmAuth.isAdmin();
  }
  function apiUrl() {
    return tmAuth.api || "/api";
  }
  function authed(path?, opt?) {
    return tmAuth.authed(path, opt).then((r?) => {
      if (!r.ok) throw new Error((r.data && (Array.isArray(r.data.message) ? r.data.message.join(", ") : r.data.message)) || "HTTP " + r.status);
      return r.data;
    });
  }
  const fmt = (d?) => (d ? new Date(d).toLocaleString() : "—");
  const PLAT = { android: "Android", windows: "Windows (.exe)", macos: "macOS", linux: "Linux (AppImage)", linux_deb: "Linux (.deb)" };

  function renderUsers(root?) {
    let page = 1,
      total = 0,
      q = "";
    root.innerHTML =
      '<div class="adm-stats" id="admStats"></div>' +
      '<p class="adm-row">' + ui.input({ id: "admQ", ph: t("Buscar email"), icon: "magnifying-glass", attrs: { "aria-label": t("Buscar email") } }) + ui.btn(t("Buscar"), { id: "admSearch", kind: "main" }) +
      '<span id="admErr" class="note" style="color:var(--red,#f66)"></span></p>' +
      '<div class="adm-scroll"><table class="adm-tbl"><thead><tr><th>Email</th><th>' +
      escH(t("Papel")) +
      "</th><th>Status</th><th>" +
      escH(t("Criado")) +
      "</th><th>" +
      escH(t("Último login")) +
      '</th><th>' +
      escH(t("Ações")) +
      '</th></tr></thead><tbody id="admRows"></tbody></table></div>' +
      '<p class="adm-row">' + ui.icon("caret-left", t("Anterior"), { id: "admPrev", kind: "plain" }) + '<span id="admPg"></span>' + ui.icon("caret-right", t("Próxima"), { id: "admNext", kind: "plain" }) + "</p>";
    const err = () => root.querySelector("#admErr");
    const load = () => {
      err().textContent = "";
      return Promise.all([
        authed("/admin/stats"),
        authed("/admin/users?page=" + page + "&limit=20" + (q ? "&q=" + encodeURIComponent(q) : "")),
      ])
        .then(([s, r]) => {
          total = r.total;
          const st = root.querySelector("#admStats");
          st.replaceChildren(
            ...[
              [t("Usuários"), s.total],
              [t("Admins"), s.admins],
              [t("Desativados"), s.disabled],
              [t("Novos 7d"), s.newLast7d],
              [t("Ativos 24h"), s.activeLast24h],
              [t("Com dados salvos"), s.withState],
            ].map(([k, v]) => {
              const d = document.createElement("div");
              d.className = "adm-chip";
              d.textContent = k + ": " + v;
              return d;
            })
          );
          root.querySelector("#admPg").textContent = t("Página {0} de {1}", page, Math.max(1, Math.ceil(total / 20)));
          const tb = root.querySelector("#admRows");
          tb.replaceChildren(
            ...r.items.map((u?) => {
              const tr = document.createElement("tr");
              [u.email || "(" + (u.displayName || t("sem email")) + ")", u.role, u.disabled ? t("desativado") : t("ativo"), fmt(u.createdAt), fmt(u.lastLoginAt)].forEach((txt?) => {
                const td = document.createElement("td");
                td.textContent = txt;
                tr.appendChild(td);
              });
              const td = document.createElement("td");
              td.className = "adm-act";
              const roleB = ui.node(ui.btn(u.role === "admin" ? t("Tornar user") : t("Tornar admin"), { sm: true }));
              const who = u.email || u.displayName || u.id;
              roleB.onclick = async () =>
                (await trConfirm(u.role === "admin" ? t("Tornar user") : t("Tornar admin"), [who, u.role === "admin" ? t("Esta pessoa perde o acesso à administração.") : t("Esta pessoa passa a ver e alterar todas as contas.")], false)) &&
                authed("/admin/users/" + u.id + "/role", { method: "PATCH", body: { role: u.role === "admin" ? "user" : "admin" } }).then(load, (e?) => (err().textContent = e.message));
              const disB = ui.node(ui.btn(u.disabled ? t("Reativar") : t("Desativar"), { sm: true, kind: u.disabled ? "plain" : "bad" }));
              disB.onclick = async () =>
                (await trConfirm(u.disabled ? t("Reativar") : t("Desativar"), [who, u.disabled ? t("Esta pessoa volta a poder entrar na conta.") : t("Esta pessoa não consegue mais entrar na conta até ser reativada.")], false)) &&
                authed("/admin/users/" + u.id + "/disabled", { method: "PATCH", body: { disabled: !u.disabled } }).then(load, (e?) => (err().textContent = e.message));
              const pwB = ui.node(ui.btn(t("Resetar senha"), { sm: true }));
              pwB.onclick = () => {
                const p = prompt(t("Nova senha para {0} (mín. 8)", u.email || u.id));
                if (!p) return;
                authed("/admin/users/" + u.id + "/reset-password", { method: "POST", body: { password: p } })
                  .then(() => alert(t("Senha alterada.")))
                  .catch((e?) => (err().textContent = e.message));
              };
              td.append(roleB, disB, pwB);
              tr.appendChild(td);
              return tr;
            })
          );
        })
        .catch((e?) => (err().textContent = e.message));
    };
    root.querySelector("#admSearch").onclick = () => {
      q = root.querySelector("#admQ").value.trim();
      page = 1;
      load();
    };
    root.querySelector("#admPrev").onclick = () => {
      if (page > 1) {
        page--;
        load();
      }
    };
    root.querySelector("#admNext").onclick = () => {
      if (page * 20 < total) {
        page++;
        load();
      }
    };
    load();
  }

  function renderDownloads(root?) {
    let platform = "android";
    root.innerHTML =
      '<p class="note">' +
      escH(t("Registre instaladores por plataforma. O celular usa o Android; o Windows pode usar o .exe ou o ZIP.")) +
      "</p>" + ui.field(t("Plataforma"), ui.select(Object.keys(PLAT).map((k?) => [k, t(PLAT[k]) || PLAT[k]] as [string, string]), { id: "admDlPl", value: platform })) + '<div id="admDlSum" class="note">' + escH(t("Carregando…")) + "</div>" +
      ui.field(t("Versão do app"), ui.input({ id: "admDlVer" })) + ui.field(t("O que mudou"), ui.area({ id: "admDlNotes" })) + ui.field(t("Arquivo"), ui.input({ id: "admDlFile", type: "file" })) +
      '<p class="btns">' + ui.btn(t("Salvar só as notas"), { id: "admDlNotesBtn", cls: "hidden" }) + ui.btn(t("Publicar download"), { id: "admDlPub", kind: "main" }) + '</p><span id="admDlErr" class="note" style="color:var(--red,#f66)"></span>';
    const sel = root.querySelector("#admDlPl");
    const err = () => root.querySelector("#admDlErr");
    const accept = (p?) =>
      p === "android"
        ? ".apk,application/vnd.android.package-archive"
        : p === "windows"
          ? ".exe"
          : p === "linux" ? ".AppImage" : p === "linux_deb" ? ".deb" : ".dmg,.zip";
    let oldSig = "";   /* linha "tm-assinatura: …" da atualização (Windows e Linux) */
    const load = () => {
      err().textContent = ""; oldSig = "";
      platform = sel.value;
      root.querySelector("#admDlFile").accept = accept(platform);
      return authed("/admin/downloads/" + platform).then((m?) => {
        const sum = root.querySelector("#admDlSum");
        const notesBtn = root.querySelector("#admDlNotesBtn");
        if (!m.published) {
          sum.textContent = t("Nada publicado para {0}.", t(PLAT[platform]) || m.label || platform);
          notesBtn.classList.add("hidden");
          root.querySelector("#admDlVer").value = window.TM_VER || "";
          root.querySelector("#admDlNotes").value = "";
          return;
        }
        const mb = m.fileSize ? (m.fileSize / (1024 * 1024)).toFixed(1) + " MB" : "—";
        const dl = apiUrl() + "/app/downloads/" + platform + "/file";
        sum.innerHTML =
          "<p><b>" +
          escH(t("Versão {0}", m.version)) +
          "</b> · " +
          mb +
          " · " +
          fmt(m.updatedAt) +
          (m.updatedBy ? " · " + escH(m.updatedBy) : "") +
          '</p><p class="note">SHA-256: <code>' +
          escH(m.sha256 || "—") +
          '</code></p><p><a href="' +
          escH(dl) +
          '" target="_blank" rel="noopener">' +
          escH(t("Link público de download")) +
          "</a></p>";
        root.querySelector("#admDlVer").value = m.version;
        oldSig = (String(m.notes || "").split("\n").find((l) => l.trim().startsWith("tm-assinatura:")) || "").trim();
        root.querySelector("#admDlNotes").value = m.notes || "";
        notesBtn.classList.remove("hidden");
      });
    };
    sel.onchange = () => load().catch((e?) => (err().textContent = e.message));
    root.querySelector("#admDlPub").onclick = () => {
      err().textContent = "";
      const f = root.querySelector("#admDlFile").files[0];
      if (!f) {
        err().textContent = t("Escolha o arquivo");
        return;
      }
      const fd = new FormData();
      fd.append("version", root.querySelector("#admDlVer").value.trim());
      /* arquivo novo: a assinatura do anterior não vale para ele */
      fd.append("notes", root.querySelector("#admDlNotes").value.split("\n").filter((l) => !oldSig || l.trim() !== oldSig).join("\n").trim());
      fd.append("file", f);
      tmAuth
        .token()
        .then((tok?) =>
          fetch(apiUrl() + "/admin/downloads/" + platform, { method: "POST", headers: { Authorization: "Bearer " + tok }, body: fd }).then((r?) =>
            r.json().then((j?) => {
              if (!r.ok) throw new Error((j && j.message) || r.statusText);
              return j;
            })
          )
        )
        .then(() => {
          root.querySelector("#admDlFile").value = "";
          alert(t("Download publicado."));
          load();
        })
        .catch((e?) => (err().textContent = e.message));
    };
    root.querySelector("#admDlNotesBtn").onclick = () => {
      err().textContent = "";
      /* editar as notas não pode tirar a assinatura: sem ela o app recusa a atualização */
      let notes = root.querySelector("#admDlNotes").value; if (oldSig && !notes.includes(oldSig)) notes = notes.trim() + "\n\n" + oldSig;
      authed("/admin/downloads/" + platform + "/notes", { method: "PUT", body: { notes } })
        .then(() => alert(t("Notas salvas.")))
        .then(load)
        .catch((e?) => (err().textContent = e.message));
    };
    load().catch((e?) => {
      const msg = e.message || String(e);
      err().textContent = msg;
      root.querySelector("#admDlSum").textContent = t("Nada publicado para {0}.", t(PLAT[platform]) || platform) + " — " + msg;
    });
  }

  /* 0.46.1: monitoramento do servidor — memória, CPU, rede (dados recebidos/enviados), atraso e fontes */
  /* 0.48.0: denúncias da comunidade — ocultar o conteúdo denunciado e marcar como resolvida */
  function renderCommunity(root?) {
    root.innerHTML = '<p class="note">' + escH(t("Denúncias da comunidade. \"Ocultar\" tira a publicação/script/comentário da vista de todos (o autor ainda vê o que é dele). Contas abusivas: desative em Usuários.")) + '</p><div class="adm-scroll"><table class="adm-tbl"><thead><tr><th>' +
      escH(t("Quando")) + "</th><th>" + escH(t("Tipo")) + "</th><th>" + escH(t("Conteúdo")) + "</th><th>" + escH(t("Motivo")) + "</th><th>" + escH(t("Por")) + '</th><th></th></tr></thead><tbody id="comRepB"><tr><td colspan="6">…</td></tr></tbody></table></div>';
    const load = () => tmAuth.authed("/community/admin/reports").then((r?) => { const tb = root.querySelector("#comRepB"); if (!r.ok){ tb.innerHTML = '<tr><td colspan="6">' + escH(t("Falha ao carregar.")) + "</td></tr>"; return; }
      tb.innerHTML = r.data.length ? r.data.map((x?) => '<tr class="' + (x.status === "open" ? "" : "muted") + '"><td>' + escH(new Date(x.at).toLocaleString()) + "</td><td>" + escH(x.type) + "</td><td>" + escH(String(x.preview || "—")) + "</td><td>" + escH(x.reason || "") + "</td><td>@" + escH(x.reporter || "?") +
        '</td><td style="white-space:nowrap">' + (["post", "script", "comment"].includes(x.type) ? ui.btn(t("Ocultar"), { sm: true, data: { h: x.id, t: x.type, i: x.targetId } }) + " " : "") + (x.status === "open" ? ui.btn(t("Resolvida"), { sm: true, data: { d: x.id } }) : "") + "</td></tr>").join("") : '<tr><td colspan="6">' + escH(t("Nenhuma denúncia.")) + "</td></tr>";
      tb.querySelectorAll("[data-h]").forEach((b?) => b.onclick = () => tmAuth.authed("/community/admin/moderate", {method:"POST", body:{type:b.dataset.t, id:b.dataset.i, hidden:true, report:b.dataset.h}}).then(load));
      tb.querySelectorAll("[data-d]").forEach((b?) => b.onclick = () => tmAuth.authed("/community/admin/moderate", {method:"POST", body:{report:b.dataset.d}}).then(load)); });
    load();
  }
  function renderServer(root?) {
    root.innerHTML = '<div class="adm-stats" id="srvChips"></div><div id="srvCharts"></div><div class="adm-scroll hidden" id="srvEng"></div><p class="note" id="srvErr" style="color:var(--red,#f66)"></p><div class="adm-scroll"><table class="adm-tbl"><thead><tr><th>' +
      escH(t("Fonte")) + "</th><th>" + escH(t("Situação")) + '</th></tr></thead><tbody id="srvSrc"></tbody></table></div><p class="note">' +
      escH(t("Uma amostra por minuto, guardada por 24 h (some quando o servidor reinicia). Rede = tudo que o servidor recebeu e enviou.")) + "</p>";
    const mb = (b?) => b >= 1073741824 ? (b / 1073741824).toFixed(2) + " GB" : b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.round(b / 1024) + " KB";
    const dur = (s?) => { const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60; return (d ? d + "d " : "") + h + "h " + m + "m"; };
    const spark = (title?, vals?, unit?, fmtv?) => { const w = 260, h = 56, mx = Math.max(1e-9, ...vals), n = vals.length;
      const pts = vals.map((v?, i?) => (n < 2 ? 0 : i / (n - 1) * w).toFixed(1) + "," + (h - 4 - v / mx * (h - 10)).toFixed(1)).join(" ");
      const lastv = vals.length ? vals[vals.length - 1] : 0;
      return '<div class="srv-sp"><div class="srv-sph"><span>' + escH(title) + "</span><b>" + escH(fmtv ? fmtv(lastv) : lastv + (unit || "")) + '</b></div><svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none"><polyline fill="none" stroke="#2962ff" stroke-width="1.5" points="' + pts + '"/></svg><div class="srv-spf"><span>24h</span><span>máx. ' + escH(fmtv ? fmtv(mx) : Math.round(mx * 10) / 10 + (unit || "")) + "</span></div></div>"; };
    let timer = 0;
    const load = () => authed("/admin/server").then((d?) => {
      if (!root.isConnected){ clearInterval(timer); return; }
      const S = d.samples || [];
      root.querySelector("#srvChips").replaceChildren(...[
        [t("No ar há"), dur(d.upS)], ["CPU", (d.last ? d.last.cpu : 0) + "% · " + d.cpus + " " + t("núcleos")], [t("Carga"), d.load.join(" / ")],
        [t("Memória do processo"), d.memMB.rss + " MB"], [t("Memória livre"), d.memMB.free + " / " + d.memMB.total + " MB"],
        [t("Rede 24h"), d.net ? "↓ " + mb(d.net.rx24h) + " · ↑ " + mb(d.net.tx24h) : "—"], [t("Rede desde o início"), d.net ? "↓ " + mb(d.net.rxTotal) + " · ↑ " + mb(d.net.txTotal) : "—"],
        ["CCXT", d.ccxtLoaded ? t("carregado") : t("não carregado")],
        [t("Alertas na nuvem"), d.alerts && d.alerts.rules ? (Object.values(d.alerts.rules) as number[]).reduce((a?, b?) => a + b, 0) + (d.alerts.rulesWithProblem ? " (" + d.alerts.rulesWithProblem + " " + t("com problema") + ")" : "") : "—"],
      ].map(([k, v]) => { const c = document.createElement("div"); c.className = "adm-chip"; c.textContent = k + ": " + v; return c; }));
      root.querySelector("#srvCharts").innerHTML = '<div class="srv-grid">' +
        spark("CPU", S.map((x?) => x.cpu), "%") + spark(t("Memória do processo"), S.map((x?) => x.rss), " MB") +
        spark(t("Rede recebida por minuto"), S.map((x?) => x.rx), "", mb) + spark(t("Rede enviada por minuto"), S.map((x?) => x.tx), "", mb) +
        spark(t("Atraso do processo"), S.map((x?) => x.lag), " ms") + spark(t("Carga do sistema"), S.map((x?) => x.load), "") + "</div>";
      /* consumo separado por motor (processador em % de um núcleo) */
      const eng = root.querySelector("#srvEng"), P = Array.isArray(d.procs) ? d.procs : [], EN = {rust:"Rust (Axum)", "node-api":"Node (API)", "node-alertas":"Node (worker)", pine:"Pineapple"};
      eng.classList.toggle("hidden", !P.length);
      eng.innerHTML = '<table class="adm-tbl"><thead><tr><th>' + escH(t("Uso por motor")) + "</th><th>CPU</th><th>RAM</th></tr></thead><tbody>" + P.map((x?) => "<tr><td>" + escH(EN[x.name] || x.name) + "</td><td>" + escH(x.cpu + "%") + "</td><td>" + escH(x.rss + " MB") + "</td></tr>").join("") + "</tbody></table>";
      const mk = (d.alerts && d.alerts.market) || {}, rows = Object.entries(mk.sources || mk || {}).slice(0, 80);
      root.querySelector("#srvSrc").innerHTML = rows.length ? rows.map(([k, v]: any) => "<tr><td>" + escH(k) + "</td><td>" + escH(typeof v === "object" ? JSON.stringify(v).slice(0, 160) : String(v)) + "</td></tr>").join("")
        : '<tr><td colspan="2">' + escH(t("Sem dados das fontes.")) + "</td></tr>";
      root.querySelector("#srvErr").textContent = "";
    }).catch((e?) => { const el = root.querySelector("#srvErr"); if (el) el.textContent = e.message; });
    load(); timer = setInterval(load, 15000);
  }

  function render(panel?, tab?) {
    if (!admin()) {
      panel.innerHTML = '<p class="note">' + escH(t("Sem permissão de administrador.")) + "</p>";
      return;
    }
    panel.innerHTML = '<nav class="adm-tabs"></nav><div class="adm-body"></div>';
    const tabs = panel.querySelector(".adm-tabs");
    const body = panel.querySelector(".adm-body");
    const TABS = [
      ["users", t("Usuários"), renderUsers],
      ["downloads", t("Downloads"), renderDownloads],
      ["server", t("Servidor"), renderServer],
      ["community", t("Comunidade"), renderCommunity],
    ];
    let cur = tab === "downloads" || tab === "server" || tab === "community" ? tab : "users";
    const show = (id?) => {
      cur = id;
      ui.segSet(tabs, tabs.querySelector('[data-tab="' + id + '"]'));
      body.innerHTML = "";
      const wrap = document.createElement("div");
      body.appendChild(wrap);
      (TABS.find((x?) => x[0] === id) || TABS[0])[2](wrap);
    };
    tabs.innerHTML = ui.tabs(TABS.map(([id, lab]) => [id, lab] as [string, string]), cur);
    tabs.onclick = (e?) => { const b = e.target.closest("[data-tab]"); if (b) show(b.dataset.tab); };
    show(cur);
  }

  window.tmAdmin = { isAdmin: admin, render };
})();