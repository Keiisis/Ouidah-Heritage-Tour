// Page du pass (QR code) : son HTML, rempli dans la langue de la personne par public/pass-ouidah/page.js. Sans React : la page
// doit s'ouvrir vite sur un téléphone, en pleine fête, avec peu de réseau.
export const GABARIT = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<title>Votre pass Ouidah · Ouidah Heritage Tour et Mairie de Ouidah</title>
<meta name="description" content="Votre pass Ouidah : programme des Vodun Days jour par jour, visites et séjours avec Ouidah Heritage Tour.">
<meta name="theme-color" content="#ffffff">
<meta name="robots" content="noindex">
<link rel="icon" href="/pass-ouidah/img/oht-embleme.webp">
<!--tete-->
<link rel="stylesheet" href="/pass-ouidah/polices/polices.css">
<link rel="stylesheet" href="/pass-ouidah/style.css">
<link rel="modulepreload" href="/pass-ouidah/page.js">
<link rel="modulepreload" href="/pass-ouidah/site.js">
<link rel="modulepreload" href="/pass-ouidah/moteur.js">
<link rel="modulepreload" href="/pass-ouidah/donnees.js">
<link rel="modulepreload" href="/pass-ouidah/photos.js">
<link rel="modulepreload" href="/pass-ouidah/son.js">
<link rel="modulepreload" href="/pass-ouidah/objets.js">
<link rel="modulepreload" href="/pass-ouidah/fa.js">
<link rel="modulepreload" href="/pass-ouidah/poudre.js">
<link rel="modulepreload" href="/pass-ouidah/textes.js">
<link rel="modulepreload" href="/pass-ouidah/qr.js">
</head>
<body data-etat="scan">
<div id="fond" aria-hidden="true"></div>
<div id="mer" aria-hidden="true"></div>
<canvas id="scene" aria-hidden="true"></canvas>
<div id="voile" aria-hidden="true"></div>

<header id="marques">
  <a class="oht" href="/" data-page="/" aria-label="Ouidah Heritage Tour"><img src="/pass-ouidah/img/oht-embleme.webp" width="96" height="96" alt=""><span>Ouidah<br>Heritage Tour</span></a>
  <img class="mairie" src="/pass-ouidah/img/mairie-clair.webp" width="618" height="132" alt="Mairie de Ouidah, République du Bénin">
</header>

<main>
  <section class="etape" data-etape="accueil" hidden>
    <div class="compte" id="compte-accueil" role="timer" hidden></div>
    <h1 id="t-accueil" tabindex="-1"></h1>
    <p id="p-accueil"></p>
    <button class="btn clair" type="button" id="commencer"><span class="pilule" data-t="creer"></span><span class="pastille" data-i="fleche"></span></button>
    <div class="portes" role="group" aria-labelledby="t-portes"><p id="t-portes" data-t="entrez"></p>
      <button class="porte" type="button" data-porte="fa"><img src="/pass-ouidah/img/porte-fa.webp" width="420" height="479" alt=""><span id="porte-fa"></span></button>
      <button class="porte" type="button" data-porte="services"><img src="/pass-ouidah/img/porte-services.webp" width="330" height="469" alt=""><span data-t="barre.services"></span></button>
      <button class="porte" type="button" data-porte="circuits"><img src="/pass-ouidah/img/porte-visites.webp" width="330" height="469" alt=""><span data-t="barre.visites"></span></button></div>
    <div class="bas"><span data-t="note"></span><label class="langue"><span class="cache" data-t="choixLangue"></span><select class="choix-langue"></select></label></div>
  </section>

  <form class="etape" data-etape="nom" hidden novalidate aria-labelledby="t-nom">
    <h2 id="t-nom" tabindex="-1" data-t="qNom"></h2>
    <p id="p-nom" data-t="photos.signe" hidden></p>
    <div class="deux">
      <div class="champ"><label for="prenom" data-t="prenom"></label><input id="prenom" name="prenom" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" maxlength="60" required aria-describedby="e-prenom"><p class="err" id="e-prenom" role="alert"></p></div>
      <div class="champ"><label for="nom" data-t="nom"></label><input id="nom" name="nom" autocomplete="family-name" autocapitalize="words" enterkeyhint="go" maxlength="60" required aria-describedby="e-nom"><p class="err" id="e-nom" role="alert"></p></div>
    </div>
    <div class="actions"><button class="btn clair" type="submit"><span class="pilule" data-t="continuer"></span><span class="pastille" data-i="fleche"></span></button><span class="pas" data-pas="1"></span></div>
  </form>

  <form class="etape" data-etape="pays" hidden novalidate aria-labelledby="t-pays">
    <h2 id="t-pays" tabindex="-1"></h2>
    <div class="champ"><label for="pays" data-t="pays"></label><select id="pays" name="pays" autocomplete="country" required></select></div>
    <p class="km" id="km" aria-live="polite"></p>
    <div class="actions"><button class="btn clair" type="submit"><span class="pilule" data-t="continuer"></span><span class="pastille" data-i="fleche"></span></button><span class="pas" data-pas="2"></span><button class="retour" type="button" data-t="revenir"></button></div>
  </form>

  <form class="etape" data-etape="contact" hidden novalidate aria-labelledby="t-contact">
    <h2 id="t-contact" tabindex="-1" data-t="qContact"></h2>
    <div class="deux">
      <div class="champ"><label for="tel" data-t="tel"></label><input id="tel" name="tel" type="tel" autocomplete="tel" inputmode="tel" enterkeyhint="next" maxlength="24" required aria-describedby="e-tel"><p class="err" id="e-tel" role="alert"></p></div>
      <div class="champ"><label for="email" data-t="email"></label><input id="email" name="email" type="email" autocomplete="email" inputmode="email" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="254" required aria-describedby="e-email"><p class="err" id="e-email" role="alert"></p></div>
    </div>
    <div class="cache" aria-hidden="true"><label for="site">Site</label><input id="site" name="site" tabindex="-1" autocomplete="off"></div>
    <div class="case"><input type="checkbox" id="suite" name="suite"><label for="suite" data-t="suite"></label></div>
    <p class="legal"><span data-t="legal"></span> <a href="/politique-de-confidentialite" data-page="/politique-de-confidentialite" data-t="conf"></a></p>
    <div class="actions"><button class="btn clair" type="submit"><span class="pilule" data-t="creer"></span><span class="pastille" data-i="fleche"></span></button><span class="pas" data-pas="3"></span><button class="retour" type="button" data-t="revenir"></button></div>
  </form>

  <span class="bout" id="b-ouidah" hidden>Ouidah</span><span class="bout" id="b-pays" hidden></span>

  <article id="suite-page" hidden>
    <section class="pass-zone" id="pass-zone" aria-labelledby="t-pass">
      <div class="pass-titre"><h1 id="t-pass" tabindex="-1"></h1></div>
      <div class="machine" id="machine"><div class="fente" id="fente" aria-hidden="true"></div><span class="souche" id="souche" aria-hidden="true"></span><div class="sortie" id="sortie"><div class="feuille" id="feuille"><div class="pass-tout" id="pass-tout"><div class="pass" id="pass">
        <div class="pass-haut"><img src="/pass-ouidah/img/oht-embleme.webp" width="96" height="96" alt="Ouidah Heritage Tour"><img class="m" src="/pass-ouidah/img/mairie-clair.webp" width="618" height="132" alt="Mairie de Ouidah, République du Bénin"></div>
        <p class="pass-nom" id="pass-nom"></p>
        <div class="pays-ligne"><p class="pass-pays" id="pass-pays"></p><span class="tampon" id="tampon" aria-hidden="true" hidden></span></div>
        <div class="pass-qr" id="pass-qr"><img width="1056" height="1056" data-alt="altQr" alt=""></div>
        <p class="pass-plus"><b data-t="accueil"></b><span data-t="presenter"></span></p>
      </div><canvas class="frange" id="frange" role="img"></canvas></div></div></div></div>
      <div class="pass-actions"><p id="pass-note" aria-live="polite"></p><button class="btn clair" type="button" id="garder"><span class="pilule"></span><span class="pastille" data-i="garder"></span></button><button class="lien" type="button" id="garder-pdf" data-t="enPdf"></button><a class="btn clair" id="voir" href="#programme"><span class="pilule" data-t="voir"></span><span class="pastille" data-i="bas"></span></a><label class="langue"><span class="cache" data-t="choixLangue"></span><select class="choix-langue"></select></label></div>
    </section>

    <section class="plein" id="programme" aria-labelledby="t-prog">
      <div class="bloc">
        <div id="direct" hidden></div>
        <h2 id="t-prog" data-t="qJours"></h2>
        <p class="une-fois" data-t="uneFois"></p>
        <div class="jours" id="jours" role="group" aria-labelledby="t-prog"></div>
        <div id="jour"></div>
      </div>
    </section>

    <section class="plein circuit" id="photos" data-photo="mosaique" aria-labelledby="t-photos"><div class="bloc">
      <h2 id="t-photos" data-t="photos.titre"></h2><p data-t="photos.texte"></p>
      <div><a class="btn clair" href="/galerie" data-page="/galerie"><span class="pilule" data-t="photos.ajouter"></span><span class="pastille" data-i="fleche"></span></a></div>
    </div></section>

    <section class="fa" id="fa" aria-labelledby="t-fa">
      <div class="fa-scene"><img src="/pass-ouidah/img/fa-plateau.webp" width="900" height="702" alt="" data-alt="fa.alt" loading="lazy" draggable="false"></div>
      <div class="bloc">
        <div id="mots-fa" aria-live="polite"><h2 id="t-fa"></h2><p id="p-fa"></p></div>
        <div role="group" aria-labelledby="q-fa"><p id="q-fa"></p><div id="fa-choix"></div></div>
        <p id="fa-prix"></p>
        <a class="lien" id="fa-lien" target="_blank" rel="noopener"></a>
      </div>
    </section>

    <section class="blanc" id="services" aria-labelledby="t-serv">
      <div><h2 id="t-serv" data-t="qServices"></h2><p id="sejour" class="sejour" aria-live="polite"></p></div>
      <div class="liste" id="liste"></div>
    </section>

    <div id="circuits"></div>

    <section class="plein" id="final" data-photo="mer"><div class="bloc fin" id="fin"></div></section>

    <section class="blanc pied">
      <footer>
        <div class="logos"><div class="oht"><img src="/pass-ouidah/img/oht-embleme.webp" width="96" height="96" alt=""><span>Ouidah<br>Heritage Tour</span></div><img src="/pass-ouidah/img/mairie-clair.webp" width="618" height="132" alt="Mairie de Ouidah, République du Bénin"></div>
        <p data-t="national"></p>
        <p><a href="/politique-de-confidentialite" data-page="/politique-de-confidentialite" data-t="conf"></a> <a href="/mentions-legales" data-page="/mentions-legales" data-t="mentions"></a> <label class="langue"><span class="cache" data-t="choixLangue"></span><select class="choix-langue"></select></label> <button type="button" id="recommencer" data-t="autre"></button></p>
      </footer>
    </section>
  </article>
</main>

<nav id="barre" hidden>
  <a href="#programme"><img src="/pass-ouidah/img/fete-128.webp" width="128" height="128" alt=""><span>Vodun Days</span></a>
  <a href="#fa" id="b-fa"><img src="/pass-ouidah/img/fa-128.webp" width="128" height="128" alt=""><span></span></a>
  <a href="#services"><img src="/pass-ouidah/img/accueil-128.webp" width="128" height="128" alt=""><span data-t="barre.services"></span></a>
  <a href="#circuits"><img src="/pass-ouidah/img/a-pied-128.webp" width="128" height="128" alt=""><span data-t="barre.visites"></span></a>
  <a href="#final" id="b-voyage"><span class="mini"><i></i><canvas class="frange" data-mini></canvas></span><span data-t="barre.voyage"></span><b id="barre-n" hidden></b></a>
</nav>
<dialog id="image-pass"><p data-t="appui"></p><form method="dialog"><button class="btn"><span class="pilule" data-t="revenir"></span></button></form></dialog>
<!--donnees-->
<script type="module" src="/pass-ouidah/page.js"></script>
</body>
</html>
`;
