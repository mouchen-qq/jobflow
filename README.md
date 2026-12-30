# Jobflow

Prospection personnelle en français. Laravel 12 et PostgreSQL conservent les entreprises, les catégories, les CV privés et l’historique. Next.js 16 relaie les requêtes /api vers Laravel sur la même machine. Sessions Laravel, protection CSRF et compte local unique. Conserver les deux services sur la boucle locale.

## Installation Windows (PowerShell)

Installer Git, PHP 8.3 ou 8.4, Composer 2, PostgreSQL 16 ou 17 et Node.js 22 LTS ou 24 avec npm. Dans le php.ini indiqué par `php --ini`, activer notamment pdo_pgsql, mbstring, fileinfo, curl, openssl, zip, xml et pdo_sqlite pour les tests. Porter upload_max_filesize à 5M et post_max_size à 10M. Redémarrer les terminaux.

Dans pgAdmin, créer une base vide **jobflow** avec un rôle local propriétaire protégé par mot de passe. Depuis un terminal connecté à GitHub avec accès au dépôt privé, exécuter les commandes suivantes.

```powershell
git clone https://github.com/mouchen-qq/jobflow.git
cd jobflow\backend
composer install
Copy-Item .env.example .env
notepad .env
```

Renseigner DB_USERNAME et DB_PASSWORD, entre guillemets si nécessaire. Vérifier le port 5432. Garder APP_DEBUG=false et ne jamais publier .env. Pour la première installation uniquement, lancer `php artisan key:generate`. Conserver cette clé pour relire les paramètres chiffrés.

```powershell
php artisan migrate
php artisan jobflow:password
php artisan serve --host=127.0.0.1 --port=8000
```

La commande jobflow:password permet aussi de remplacer le mot de passe. Ouvrir un second terminal à la racine du dépôt.

```powershell
cd frontend
npm ci
npm run build
npm start
```

Ouvrir **http://127.0.0.1:3000**. Pour les démarrages suivants, relancer les deux serveurs. En développement, utiliser npm run dev. Les tests backend utilisent SQLite en mémoire avec `php artisan test`. Le contrôle frontend utilise `npm run lint` et `npm run build`.

## Première utilisation

1. Dans Paramètres, saisir le parcours, les préférences et la signature à ajouter en fin de candidature. Dans Mes CV, ajouter un PDF ou DOCX de confiance (5 Mo max). Le premier devient le CV par défaut. Les fichiers restent dans backend/storage/app/private. Supprimer un CV garde son nom dans l’historique et retire le fichier.
2. Dans Entreprises, choisir Importer et le JSON privé fourni séparément. Vérifier les lignes et cliquer sur chaque nouvelle catégorie acceptée, puis sur Confirmer. Les noms et domaines déjà connus sont ignorés. Les catégories existantes sont retrouvées par nom normalisé. Les lignes invalides sont ignorées et indiquées dans l’aperçu. Pour tester sans données personnelles, `php artisan db:seed` ajoute une fiche fictive.
3. Les formats acceptés sont JSON (tableau d’objets), Excel (première feuille) et CSV UTF-8, 500 lignes et 5 Mo maximum. Importer uniquement des fichiers fiables. Utiliser les colonnes de l’export Excel ou CSV. Seul name est obligatoire. priority accepte A, B ou C. categories et sources sont des tableaux JSON ou des listes séparées par |. Les autres champs sont location, website, email, email_type, staff, contact, maps, search, activity, roles, exclusions, notes, subject et body. Les exports reprennent les entreprises filtrées avec leurs textes, à conserver en privé.
4. Ouvrir une ligne pour modifier le texte, choisir un CV et fixer le délai de relance. **Enregistrer à envoyer** crée un instantané local. Ouvrir la ligne dans Candidatures pour préparer Gmail. Sans connexion OAuth, le lien préremplit Gmail et nécessite de joindre le CV manuellement. Aucun suivi automatique dans ce mode.
5. Le statut En attente exige une vérification Gmail positive. Les réponses, entretiens, refus et erreurs de livraison sont à renseigner manuellement. Les relances dues apparaissent dans Candidatures. Aucune relance ni candidature ne part automatiquement.

## Connexions facultatives

Activer Gmail API dans Google Cloud. Configurer l’écran de consentement et ajouter le compte aux utilisateurs de test. Créer un client OAuth de type application Web avec **http://127.0.0.1:3000/api/callback** comme URI autorisée. Dans Paramètres, saisir le client ID et le secret, vérifier cette URI puis cliquer sur Connecter Gmail. Utiliser le même hôte pendant tout le parcours.

Les autorisations gmail.compose et gmail.metadata permettent la création de brouillons avec pièce jointe et la lecture des métadonnées du fil. Gmail inclut une capacité d’envoi dans la première autorisation. Jobflow n’appelle aucune API d’envoi. Relire le brouillon dans Gmail, envoyer manuellement puis cliquer sur Vérifier l’envoi. Jobflow vérifie la disparition du brouillon et un message SENT au bon destinataire dans le même fil. Un changement de fil ou de destinataire peut empêcher la confirmation. En cas de coupure pendant la création, vérifier les brouillons dans Gmail avant de réessayer. Déconnecter efface le jeton local. Pour révoquer l’autorisation, utiliser aussi les paramètres de sécurité Google.

La clé OpenAI est facultative. Améliorer avec OpenAI transmet le texte, le profil, les préférences et des informations de la fiche à l’API (gpt-4.1-mini, facturation possible). Générer localement reste hors ligne. Le serveur chiffre les secrets et le jeton de renouvellement avec APP_KEY et ne les renvoie jamais dans les réponses de configuration. Les candidatures et CV restent lisibles par les administrateurs du poste. Protéger les sauvegardes et ne pas exposer ce serveur personnel sur Internet.
