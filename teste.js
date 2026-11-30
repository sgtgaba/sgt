// SGT · Usuários de teste (só para o(a) Programador(a))
// Na Área técnica, abre o SGT numa aba nova já logada como um usuário FICTÍCIO,
// sem senha, para testar ferramentas como outra pessoa (ex.: Ciclo de Desenvolvimento).
// A sessão de teste fica só naquela aba; a sua sessão continua na aba original.
// Usa as funções globais do index.html: $, api, aviso, esc, lerSessao, renovar, guardarSessao,
// abrirInicio, SUPABASE_URL, CHAVE_PUBLICA.
(() => {
  const FUNCAO_TESTE = SUPABASE_URL + "/functions/v1/entrar-teste";
  const rpc = (f, corpo) => api("/rest/v1/rpc/" + f, { method: "POST", body: JSON.stringify(corpo || {}) });

  // ---------- Faixa de aviso na aba de teste
  function faixa(nome) {
    if (document.getElementById("faixa-teste")) return;
    const d = document.createElement("div");
    d.id = "faixa-teste";
    d.style.cssText = "position:sticky;top:0;z-index:9999;background:#E00E1B;color:#fff;padding:8px 14px;font:600 14px/1.3 system-ui,sans-serif;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap";
    d.innerHTML = `<span>🧪 Aba de teste · você está como <b>${esc(nome)}</b>. Nada aqui é de uma pessoa real.</span>
      <button type="button" style="width:auto;margin:0;padding:4px 10px;background:#fff;color:#E00E1B;border:0;border-radius:6px;font-weight:700;cursor:pointer">Fechar aba de teste</button>`;
    d.querySelector("button").addEventListener("click", () => { try { sessionStorage.clear(); } catch {} window.close(); });
    document.body.prepend(d);
  }
  try { const n = sessionStorage.getItem("sgt-teste"); if (n) faixa(n); } catch {}

  // ---------- Aba nova: pede a sessão de teste à aba que a abriu
  if (location.hash === "#teste" && window.opener) {
    history.replaceState(null, "", location.pathname);
    const receber = async (e) => {
      if (e.origin !== location.origin || e.source !== window.opener || !e.data || e.data.tipo !== "sgt-teste-sessao") return;
      window.removeEventListener("message", receber);
      const s = e.data.sessao;
      try { sessionStorage.clear(); sessionStorage.setItem("sgt-teste", s.nome); } catch {}
      guardarSessao(s);
      faixa(s.nome);
      try { await abrirInicio(); } catch { aviso("a-entrar", "Não foi possível abrir a sessão de teste. Feche esta aba e tente de novo."); }
    };
    window.addEventListener("message", receber);
    window.opener.postMessage({ tipo: "sgt-teste-pronto" }, location.origin);
  }

  // ---------- Aba do(a) Programador(a): entrega a sessão quando a aba nova pedir
  const pendentes = new Map(); // janela -> Promise da sessão
  window.addEventListener("message", async (e) => {
    if (e.origin !== location.origin || !e.data || e.data.tipo !== "sgt-teste-pronto") return;
    const p = pendentes.get(e.source); if (!p) return;
    pendentes.delete(e.source);
    try { const sessao = await p; e.source.postMessage({ tipo: "sgt-teste-sessao", sessao }, location.origin); }
    catch (err) { try { e.source.close(); } catch {} aviso("a-teste", err.message || "Não foi possível abrir o usuário de teste."); }
  });

  async function sessaoDe(id, tentou = false) {
    const s = lerSessao(); if (!s) throw new Error("Sua sessão expirou. Entre novamente.");
    const r = await fetch(FUNCAO_TESTE, { method: "POST",
      headers: { "Content-Type": "application/json", apikey: CHAVE_PUBLICA, Authorization: "Bearer " + s.t },
      body: JSON.stringify({ colaborador_id: id }) });
    if (r.status === 401 && !tentou && await renovar()) return sessaoDe(id, true);
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.ok) throw new Error(d.erro || "Não foi possível abrir o usuário de teste.");
    return d;
  }

  function abrirComo(id) {
    aviso("a-teste", "");
    const w = window.open(location.pathname + "#teste", "_blank"); // abre já no clique, para o navegador não bloquear
    if (!w) return aviso("a-teste", "O navegador bloqueou a aba nova. Permita pop-ups para o SGT e tente de novo.");
    pendentes.set(w, sessaoDe(id));
  }

  // ---------- Bloco na Área técnica
  const sec = document.getElementById("v-tecnica");
  if (!sec) return;
  const bloco = document.createElement("div");
  bloco.innerHTML = `<h2>Usuários de teste</h2>
    <p class="sub">Pessoas fictícias para testar o SGT como outra pessoa, sem senha. Cada botão abre uma aba nova já logada; a sua sessão continua aqui.
    Elas não entram em ciclos reais nem recebem nada de pessoas reais. Os avisos por e-mail delas chegam no seu Gmail (tailsonsmerces+…).</p>
    <div class="ferramentas" id="teste-lista"><div class="ajuda">Carregando…</div></div>
    <h2>Ciclo de Desenvolvimento de teste</h2>
    <p class="sub">Abre um ciclo só com os fictícios: a Coordenação Teste avalia o Articulador Teste. Você faz a calibração e o alinhamento pelo seu próprio perfil.
    Abrir de novo apaga o teste anterior e recomeça do zero. Não bloqueia nem muda a numeração dos ciclos reais.</p>
    <div class="ferramentas">
      <button class="ferr" id="teste-ciclo"><span class="ico">↻</span><span>Abrir ciclo de teste<small>Recomeça do zero, com prazos a partir de hoje</small></span></button>
      <button class="ferr" id="teste-limpar"><span class="ico">⌫</span><span>Apagar dados de teste<small>Ciclo, respostas, PDI, encontros, portfólio e avisos dos fictícios</small></span></button>
    </div>
    <div class="aviso" id="a-teste" role="status"></div>`;
  sec.appendChild(bloco);

  async function carregar() {
    const el = document.getElementById("teste-lista");
    try {
      const l = await rpc("teste_usuarios");
      if (!l || !l.length) { el.innerHTML = `<div class="ajuda">Nenhum usuário de teste cadastrado.</div>`; return; }
      el.innerHTML = l.map(u => `<button class="ferr" data-teste="${u.id}"><span class="ico">${u.papel === "coordenacao" ? "◎" : "●"}</span>
        <span>Abrir como ${esc(u.nome)}<small>${u.papel === "coordenacao" ? "Avalia, dá feedback e monta o PDI" : "Autoavaliação, feedback, PDI e portfólio"} · aba nova</small></span></button>`).join("");
      el.querySelectorAll("[data-teste]").forEach(b => b.addEventListener("click", () => abrirComo(b.dataset.teste)));
    } catch (e) { el.innerHTML = `<div class="ajuda">Não foi possível carregar os usuários de teste.</div>`; }
  }
  // carrega sempre que a Área técnica for aberta
  new MutationObserver(() => { if (!sec.classList.contains("oculto")) carregar(); }).observe(sec, { attributes: true, attributeFilter: ["class"] });

  document.getElementById("teste-ciclo").addEventListener("click", async (e) => {
    if (!confirm("Abrir o ciclo de teste? Se já houver um, tudo o que foi feito nele será apagado.")) return;
    const b = e.currentTarget; b.disabled = true;
    try {
      await rpc("dc_teste_abrir", { p_instrumento: window.CicloInstrumento });
      aviso("a-teste", "Ciclo de teste aberto. Use os botões acima para entrar como Coordenação Teste e como Articulador Teste.", "ok");
    } catch (err) { if (err.message !== "sessao") aviso("a-teste", err.message); }
    finally { b.disabled = false; }
  });
  document.getElementById("teste-limpar").addEventListener("click", async (e) => {
    if (!confirm("Apagar tudo o que foi feito pelos usuários de teste? Eles continuam cadastrados.")) return;
    const b = e.currentTarget; b.disabled = true;
    try { await rpc("dc_teste_limpar"); aviso("a-teste", "Dados de teste apagados.", "ok"); }
    catch (err) { if (err.message !== "sessao") aviso("a-teste", err.message); }
    finally { b.disabled = false; }
  });
})();
