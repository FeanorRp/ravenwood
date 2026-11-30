// Theme choisi (avant l'affichage, pour eviter un flash de couleur).
try{var m=/[?&]palette=(\w+)/.exec(location.search),p=m?m[1]:localStorage.getItem("rw-palette");if(/^(mangemort|gryffondor|serpentard|serdaigle|poufsouffle)$/.test(p||""))document.documentElement.dataset.palette=p}catch(e){}
