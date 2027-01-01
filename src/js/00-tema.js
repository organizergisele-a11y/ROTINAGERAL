/* aplicado antes do desenho da página, para não piscar o tema errado */
(function(){
  var p = {}; try { p = JSON.parse(localStorage.getItem("rotinaGeral.pref") || "{}"); } catch(e) {}
  var t = p.tema === "claro" || p.tema === "escuro" ? p.tema : (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro");
  document.documentElement.dataset.tema = t;
  document.documentElement.dataset.lateral = p.lateral === "fechada" ? "fechada" : "aberta";
  var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = t === "escuro" ? "#141511" : "#F5F5F1";
})();
