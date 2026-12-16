// Theme choisi (avant l'affichage, pour eviter un flash de couleur).
try{var m=/[?&]palette=(\w+)/.exec(location.search),p=m?m[1]:localStorage.getItem("rw-palette");if(/^(mangemort|gryffondor|serpentard|serdaigle|poufsouffle)$/.test(p||""))document.documentElement.dataset.palette=p}catch(e){}
// Animations calmes (choix du visiteur, menu Theme).
try{if(localStorage.getItem("rw-calme")==="1")document.documentElement.classList.add("rw-calme")}catch(e){}
try{var t=localStorage.getItem("rw-txt");if(t==="l"||t==="xl")document.documentElement.classList.add("rw-txt-"+t);if(localStorage.getItem("rw-lisible")==="1")document.documentElement.classList.add("rw-lisible")}catch(e){}
// Deconnexion generale : changer ce numero deconnecte tous les onglets a leur prochain chargement (notes et favoris gardes).
try{var ep="20261216";if(sessionStorage.getItem("rw-epoch")!==ep){["portal","staff-code","token"].forEach(function(k){sessionStorage.removeItem("rw-"+k)});sessionStorage.setItem("rw-epoch",ep)}}catch(e){}
