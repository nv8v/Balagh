# Réponse aux incidents

[English (référence)](../incident-response.md) · **Français**

En cas de divergence, le texte anglais fait foi. Les étapes juridiques (qui notifier, et quand) sont
décidées par le propriétaire avec le correspondant protection des données de la commune et l'avocat ;
ce document ne prend pas cette décision.

## 1. Ce qui constitue un incident

| Niveau | Exemples | Délai de réaction |
| --- | --- | --- |
| **SEV-1** | Données personnelles exposées ou possiblement exposées (noms, e-mails, positions exactes, photos des signalants) ; un attaquant avec un accès agent ou administrateur ; fuite de la clé service-role ; le site affiche un contenu que nous n'avons pas publié. | Immédiatement, jour et nuit |
| **SEV-2** | Les citoyens ne peuvent plus signaler ni se connecter ; la carte publique est indisponible ; des e-mails de statut envoyés aux mauvaises personnes ; une alerte honeytoken. | 1 heure |
| **SEV-3** | Une fonction en panne avec contournement ; pages lentes ; e-mails en retard. | Jour ouvré suivant |

En cas de doute, choisir le niveau le plus élevé.

## 2. Rôles

- **Responsable d'incident** : le premier mainteneur qui confirme l'incident. Décide, coordonne, tient le journal.
- **Propriétaire** : informé immédiatement pour SEV-1 et SEV-2. Décide de la communication publique et
  de la notification aux autorités et aux personnes concernées.
- **Correspondant protection des données** de la commune : informé immédiatement pour tout SEV-1
  impliquant des données personnelles.

Les contacts figurent dans la liste du propriétaire, pas dans ce dépôt.

## 3. Les 30 premières minutes

1. **Ouvrir un journal** : document privé avec les heures (UTC), ce qui a été constaté, fait, et par qui.
2. **Contenir sans détruire de preuves** :
   - Clé ou secret divulgué : le renouveler (`docs/runbook.md`, « Rotating secrets »).
   - Compte du personnel compromis : Dashboard → Authentication → l'utilisateur → **Ban** ; puis retirer
     le rôle avec `public.admin_set_role` (la trace d'audit est conservée).
   - Abus depuis certaines adresses : `SECURITY_RESPONDER_MODE=enforce` ou blocage dans Cloudflare.
   - Mauvais déploiement : revenir à la version précédente du site (`docs/runbook.md`).
   - E-mails erronés : les suspendre (`update private.notification_settings set webhook_url = null;`).
   - Ne **pas** supprimer de journaux, lignes, comptes ou fichiers ; ne pas encore restaurer de sauvegarde.
3. **Préserver les preuves** : exporter les journaux Postgres, Auth et Edge Functions ainsi que
   `private.security_audit_logs` pour la période. Les conserver uniquement dans le dossier privé de l'incident.
4. **Évaluer** : quelles données, combien de personnes, depuis quand, est-ce toujours en cours ?
5. **Informer** le propriétaire (et le correspondant protection des données) avec des faits uniquement.

## 4. Incidents de données personnelles

- Établir les catégories de données et les personnes concernées à l'aide de `docs/data-inventory.md`.
- Le propriétaire, avec le correspondant protection des données et l'avocat, décide s'il faut notifier
  la CNDP (loi 09-08) et les personnes concernées, quand, et en quels termes. Consigner la décision et
  ses motifs dans le journal, y compris une décision de ne pas notifier.
- Ne jamais mettre de données personnelles dans les canaux de discussion, tickets, outils de suivi
  d'erreurs ou dans ce dépôt pendant l'enquête. Désigner les personnes par référence de signalement ou
  identifiant de compte.

## 5. Communication

- Bandeau sur le site : seulement ce dont les usagers ont besoin (ce qui ne marche pas, quoi faire,
  prochaine mise à jour).
- Ne pas spéculer sur les causes, les attaquants ou les chiffres avant confirmation.
- Modèle : « Depuis [heure], [fonction] est indisponible. Vos signalements sont en sécurité / Nous
  vérifions si [données] ont été concernées. Prochaine mise à jour à [heure]. »

## 6. Rétablissement et clôture

1. Corriger la cause par un changement normal et relu (migration, fonction, déploiement). Ne restaurer
   une sauvegarde que si des données ont été perdues ou abîmées, et sur décision du propriétaire.
2. Surveiller la disponibilité, le suivi d'erreurs et les alertes de sécurité pendant 24 heures.
3. Sous cinq jours ouvrés, rédiger un retour d'expérience sans recherche de coupable : chronologie,
   impact, cause, ce qui a fonctionné, actions avec responsables et dates. Ajouter un test ou un
   contrôle qui l'aurait détecté.
4. Mettre à jour ce document et le runbook si une étape manquait ou était fausse.
