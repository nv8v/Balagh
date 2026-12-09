import type { LegalContent } from "./types";

const content: LegalContent = {
  draftNotice:
    "Projet en attente de validation par un juriste qualifié. Ce texte décrit le fonctionnement réel de Balagh mais n'a pas encore de valeur juridique définitive.",
  contentsLabel: "Sommaire",
  privacy: {
    title: "Politique de confidentialité",
    intro:
      "Balagh collecte uniquement ce qui est nécessaire pour traiter vos signalements. Rien de ce qui vous identifie n'est affiché publiquement. Cette page explique, en langage simple, quelles données sont traitées, pourquoi, pendant combien de temps et quels sont vos droits.",
    sections: [
      {
        id: "controller",
        title: "Qui est responsable",
        paragraphs: [
          "Le responsable du traitement est l'administration qui exploite Balagh : [nom de l'administration et adresse — à compléter]. Pour toute question sur vos données, écrivez à [adresse de contact protection des données — à compléter].",
          "Le traitement est soumis à la loi marocaine n° 09-08 relative à la protection des personnes physiques à l'égard du traitement des données à caractère personnel, sous le contrôle de la CNDP. Numéro de déclaration ou d'autorisation CNDP : [à compléter].",
        ],
      },
      {
        id: "collect",
        title: "Ce que nous collectons",
        paragraphs: ["Nous traitons uniquement :"],
        items: [
          "votre adresse e-mail et, si vous le souhaitez, le nom que vous indiquez à l'inscription ;",
          "votre langue préférée et votre choix de recevoir ou non les e-mails de suivi ;",
          "le contenu de vos signalements : catégorie, description, adresse facultative, emplacement et photos ;",
          "des journaux techniques et de sécurité (adresse IP, navigateur, date) pour protéger le service.",
        ],
      },
      {
        id: "purposes",
        title: "Pourquoi nous les utilisons",
        paragraphs: [
          "Vos données servent à transmettre le problème au service municipal compétent, à vous informer de son avancement, à éviter les doublons et les abus, et à assurer la sécurité du service. Elles ne sont jamais vendues ni utilisées pour de la publicité.",
          "Base légale proposée : l'exécution d'une mission d'intérêt public pour le traitement des signalements, votre consentement pour les éléments facultatifs (nom, photos, position GPS) et l'intérêt légitime pour la sécurité. Ces bases doivent être confirmées par un juriste.",
        ],
      },
      {
        id: "public",
        title: "Ce qui est public",
        paragraphs: [
          "La carte publique affiche la référence du signalement, sa catégorie, son statut, l'arrondissement, la date, les photos et un emplacement volontairement approximatif (décalé de 15 à 35 mètres).",
          "Votre nom, votre adresse e-mail, la description et l'adresse que vous avez saisies ne sont jamais publics. Les signalements rejetés ou masqués par le personnel n'apparaissent pas sur la carte.",
        ],
      },
      {
        id: "photos-location",
        title: "Photos et position",
        paragraphs: [
          "Les photos sont prises avec l'appareil photo de votre téléphone. Avant l'envoi, elles sont redimensionnées et les métadonnées (EXIF, dont la position GPS et le modèle de l'appareil) sont supprimées. Évitez de photographier des visages ou des plaques d'immatriculation.",
          "Votre position n'est demandée que lorsque vous appuyez sur « Utiliser ma position ». Elle sert uniquement à placer l'épingle de ce signalement ; vous pouvez la déplacer ou la placer à la main. L'emplacement exact n'est visible que par le personnel chargé du signalement.",
        ],
      },
      {
        id: "staff-access",
        title: "Qui voit vos informations",
        paragraphs: [
          "Les agents ne voient que les signalements de leur service et, pour ceux-ci, le nom indiqué sur le compte de l'auteur. Les administrateurs peuvent voir tous les signalements et la liste des comptes (adresse e-mail comprise) pour gérer les accès.",
          "Les accès du personnel sont protégés par une vérification en deux étapes et chaque action sensible est enregistrée dans un journal d'audit.",
        ],
      },
      {
        id: "publication",
        title: "Règles de publication pour le personnel",
        paragraphs: [
          "Le personnel peut publier le statut d'un signalement et des notes destinées à l'auteur. Les notes marquées « internes » ne sont visibles que par le personnel.",
          "Un signalement est masqué de la carte publique lorsque la photo ou le texte montre une personne identifiable, une plaque d'immatriculation, l'intérieur d'un domicile, des données personnelles, un contenu offensant ou un site sensible pour la sécurité, ou lorsque l'auteur le demande.",
          "La décision revient à l'agent du service responsable ou à un administrateur. En cas de désaccord, un administrateur tranche. Un signalement rejeté n'est jamais publié.",
        ],
      },
      {
        id: "emails",
        title: "E-mails",
        paragraphs: [
          "Nous envoyons les e-mails nécessaires au compte (confirmation, lien de connexion, réinitialisation du mot de passe) et, si vous l'acceptez, un e-mail à chaque changement de statut de vos signalements. Ces e-mails ne contiennent jamais l'emplacement exact ni les notes internes.",
          "Vous pouvez désactiver les e-mails de suivi dans Paramètres ou avec le lien de désinscription présent dans chaque e-mail.",
        ],
      },
      {
        id: "storage",
        title: "Stockage dans votre navigateur",
        paragraphs: [
          "Balagh n'utilise ni cookie publicitaire ni outil de mesure d'audience. Il enregistre seulement dans votre navigateur :",
        ],
        items: [
          "balagh.theme : votre choix d'apparence (Aïn Diab clair ou sombre) ;",
          "balagh.lang : la langue choisie ;",
          "balagh.help.report : le fait que vous avez fermé la carte d'aide du formulaire ;",
          "balagh.intro (pour la session seulement) : l'animation d'accueil déjà vue ;",
          "sb-…-auth-token : votre session de connexion Supabase, supprimée à la déconnexion.",
          "Si la vérification anti-robot Cloudflare Turnstile est activée, Cloudflare peut déposer des données techniques nécessaires à cette vérification.",
        ],
      },
      {
        id: "processors",
        title: "Prestataires et transferts",
        paragraphs: [
          "Balagh s'appuie sur des prestataires techniques : Supabase (base de données, authentification, stockage des photos), l'hébergeur du site, un service d'envoi d'e-mails et, si activé, un outil de suivi des erreurs configuré pour ne recevoir aucune donnée personnelle.",
          "Certains de ces prestataires sont situés hors du Maroc. Ces transferts sont soumis à l'autorisation de la CNDP et à des engagements contractuels de confidentialité.",
        ],
      },
      {
        id: "security",
        title: "Sécurité et conservation",
        paragraphs: [
          "Les échanges sont chiffrés (HTTPS), les photos sont stockées dans un espace privé et chaque compte n'accède qu'à ce qui le concerne. Les durées de conservation figurent dans le tableau ci-dessous.",
        ],
      },
      {
        id: "rights",
        title: "Vos droits",
        paragraphs: [
          "Conformément à la loi 09-08, vous avez un droit d'accès, de rectification et d'opposition. Dans Paramètres, vous pouvez télécharger vos données (fichier JSON) et supprimer votre compte.",
          "Quand vous supprimez votre compte, vos signalements publics restent visibles pour l'intérêt général, mais le lien avec votre personne est supprimé définitivement. Vous pouvez aussi saisir la CNDP (www.cndp.ma).",
        ],
      },
      {
        id: "changes",
        title: "Modifications",
        paragraphs: [
          "Nous mettrons cette page à jour si le service change. La date de dernière mise à jour figure en haut de la page. Un changement important sera signalé dans l'application.",
        ],
      },
    ],
  },
  terms: {
    title: "Conditions d'utilisation",
    intro: "En utilisant Balagh, vous acceptez ces règles simples, qui gardent le service utile pour tout le monde.",
    sections: [
      {
        id: "purpose",
        title: "Objet du service",
        paragraphs: [
          "Balagh permet aux habitants de signaler des problèmes dans l'espace public de Casablanca et de suivre leur traitement. Ce n'est pas un service d'urgence : en cas de danger, appelez le 19 (police), le 15 (protection civile) ou le 177 (gendarmerie royale).",
        ],
      },
      {
        id: "account",
        title: "Votre compte",
        paragraphs: [
          "Utilisez une adresse e-mail valide et gardez votre mot de passe secret. Vous êtes responsable des signalements envoyés depuis votre compte. Un compte par personne.",
        ],
      },
      {
        id: "content",
        title: "Signalements acceptés",
        paragraphs: ["Décrivez des problèmes réels avec exactitude. Il est interdit d'envoyer :"],
        items: [
          "des données personnelles (noms, numéros de téléphone, plaques d'immatriculation) dans la description ;",
          "des photos de personnes identifiables ou de l'intérieur d'un domicile ;",
          "des insultes, menaces, contenus discriminatoires ou publicitaires ;",
          "de faux signalements ou des envois répétés du même problème.",
        ],
      },
      {
        id: "privacy",
        title: "Vie privée",
        paragraphs: [
          "Votre nom n'est jamais public. Le traitement de vos données est décrit dans la politique de confidentialité, qui fait partie de ces conditions.",
        ],
      },
      {
        id: "moderation",
        title: "Modération",
        paragraphs: [
          "Le personnel municipal peut rejeter un signalement en indiquant un motif, le masquer de la carte publique ou suspendre un compte qui ne respecte pas ces règles. Le rejet est définitif.",
        ],
      },
      {
        id: "licence",
        title: "Utilisation de vos contenus",
        paragraphs: [
          "En envoyant un signalement, vous autorisez l'administration à utiliser et à publier sa catégorie, son statut, ses photos et son emplacement approximatif dans le cadre du service public. Vous déclarez avoir le droit de partager ces photos.",
        ],
      },
      {
        id: "availability",
        title: "Disponibilité",
        paragraphs: [
          "Le service est fourni en l'état. Les délais de traitement dépendent des services responsables et ne sont pas garantis. Nous pouvons interrompre le service pour maintenance.",
        ],
      },
      {
        id: "closing",
        title: "Fermeture du compte",
        paragraphs: [
          "Vous pouvez supprimer votre compte à tout moment dans Paramètres. Vos signalements publics restent visibles sans lien avec vous.",
        ],
      },
      {
        id: "law",
        title: "Droit applicable",
        paragraphs: [
          "Ces conditions sont régies par le droit marocain. Juridiction compétente : [à confirmer par un juriste].",
        ],
      },
    ],
  },
  retention: {
    title: "Durées de conservation",
    intro: "Durées proposées, à valider par l'administration et un juriste.",
    columns: { data: "Données", period: "Durée", note: "Ce qui se passe ensuite" },
    rows: [
      { id: "account", data: "Compte (e-mail, nom, langue)", period: "Jusqu'à la suppression du compte", note: "Supprimé définitivement ; les signalements publics restent sans lien avec vous." },
      { id: "reports", data: "Signalements", period: "Conservés comme archive du service public", note: "Le lien avec l'auteur est supprimé si le compte est supprimé." },
      { id: "photos", data: "Photos", period: "Comme le signalement", note: "Photos non rattachées à un signalement : supprimées automatiquement." },
      { id: "history", data: "Historique et notes", period: "Comme le signalement", note: "Le nom de l'agent est retiré si son compte est supprimé." },
      { id: "emails", data: "Envois d'e-mails de suivi", period: "90 jours", note: "Supprimés ; ils servent seulement à éviter les envois répétés." },
      { id: "contact", data: "Messages du formulaire de contact", period: "12 mois dans la boîte de réception", note: "Non conservés par Balagh ; seule une empreinte anonyme sert à limiter les envois (24 heures)." },
      { id: "security", data: "Journaux de sécurité", period: "400 jours (90 jours minimum)", note: "Supprimés automatiquement." },
      { id: "browser", data: "Stockage du navigateur", period: "Jusqu'à ce que vous l'effaciez", note: "La session est supprimée à la déconnexion." },
    ],
  },
};

export default content;
