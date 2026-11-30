// Reglement en texte (retranscrit des deux affiches d'origine). A editer a la main.
window.REGLEMENT = {
  bareme: {
    title: "Barème officiel des points",
    subtitle: "Coupe des Quatre Maisons",
    gains: [
      { pts: "+1", motif: "Participation particulièrement remarquable à un cours", freq: "Rare" },
      { pts: "+1", motif: "Entraide exceptionnelle envers un camarade", freq: "Rare" },
      { pts: "+2", motif: "Réussite d'une épreuve particulièrement difficile", freq: "Très rare" },
      { pts: "+2", motif: "Acte remarquable représentant les valeurs de sa maison", freq: "Très rare" },
      { pts: "+3", motif: "Acte héroïque ou exploit exceptionnel", freq: "Exceptionnel" }
    ],
    pertes: [
      { pts: "−1", motif: "Insolence répétée envers un professeur", freq: "Rare" },
      { pts: "−1", motif: "Perturbation volontaire et répétée d'un cours", freq: "Rare" },
      { pts: "−2", motif: "Désobéissance grave à un professeur", freq: "Très rare" },
      { pts: "−2", motif: "Manque de respect grave envers un membre de l'école", freq: "Très rare" },
      { pts: "−3", motif: "Mise en danger volontaire d'un élève", freq: "Exceptionnel" },
      { pts: "−3", motif: "Utilisation dangereuse ou interdite de la magie", freq: "Exceptionnel" },
      { pts: "−3", motif: "Faute particulièrement grave portant atteinte à Poudlard", freq: "Exceptionnel" }
    ],
    regles: [
      { icon: "star", name: "Gain maximum", text: "+3 points par action." },
      { icon: "minus", name: "Perte maximum", text: "−3 points par action." },
      { icon: "people", name: "Attribution", text: "Uniquement par un professeur ou un membre autorisé." },
      { icon: "scales", name: "Justification", text: "Chaque décision doit être justifiée." },
      { icon: "cycle", name: "Répétition", text: "Une même action ne peut pas être récompensée ou sanctionnée plusieurs fois." },
      { icon: "shield", name: "Équité", text: "Toutes les maisons sont soumises aux mêmes règles." },
      { icon: "warning", name: "Trolls", text: "Aucun retrait de points pour les trolls : un signalement au staff doit être effectué." },
      { icon: "alert", name: "Comportements « weshwesh »", text: "Aucun retrait de points : un signalement au staff doit être effectué." }
    ],
    principe: "Les points ne sont pas distribués pour les actions ordinaires du quotidien. Un élève qui suit simplement les règles fait son devoir. Se distinguer véritablement est ce qui mérite une récompense. De même, une simple maladresse ne mérite pas une sanction."
  },
  professeurs: {
    title: "Règlement des professeurs",
    subtitle: "Règles et bonnes pratiques à l'attention du corps professoral",
    regles: [
      { icon: "quill", name: "Langage adapté à l'année 1890", text: "Veillez à employer un vocabulaire cohérent avec l'époque et l'univers de Poudlard (année 1890)." },
      { icon: "hand", name: "Comportement respectueux", text: "Adoptez en tout temps une attitude bienveillante et respectueuse envers les élèves. Toute forme d'insulte est interdite." },
      { icon: "scales", name: "Respect du barème de points", text: "Attribuez ou retirez des points aux maisons uniquement selon le barème officiel de la Coupe des Quatre Maisons." },
      { icon: "hourglass", name: "Punitions cohérentes et non abusives", text: "Les punitions doivent être justifiées, en lien avec la faute commise et proportionnées. Leur durée ne doit en aucun cas dépasser 15 minutes." },
      { icon: "wand", name: "Transplanage (Apparition)", strong: "Le transplanage est totalement interdit.", text: "Seuls la Directrice, le Co-Directeur, ainsi que certains membres du Ministère de la Magie sont autorisés à y recourir." }
    ],
    rappel: "Vous incarnez l'autorité et l'exemplarité de Poudlard. Votre rôle est d'encadrer, d'enseigner et de guider les élèves dans un cadre juste, immersif et bienveillant."
  }
};
