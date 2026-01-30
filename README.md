# imgflip MCP Server

Serveur MCP (Model Context Protocol) pour creer des memes via l'API imgflip.com.

## Installation

```bash
npm install
npm run build
```

## Configuration

Creez un compte gratuit sur [imgflip.com](https://imgflip.com) puis configurez vos identifiants:

```bash
export IMGFLIP_USERNAME="votre_username"
export IMGFLIP_PASSWORD="votre_password"
```

## Utilisation avec Claude Desktop

Ajoutez cette configuration dans votre fichier `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "imgflip": {
      "command": "node",
      "args": ["/chemin/vers/imgflip_mcp/dist/index.js"],
      "env": {
        "IMGFLIP_USERNAME": "votre_username",
        "IMGFLIP_PASSWORD": "votre_password"
      }
    }
  }
}
```

## Outils disponibles

### `get_meme_templates`
Liste les templates de memes populaires.

**Parametres:**
- `limit` (optionnel): Nombre max de templates a retourner (defaut: 20)

### `search_meme_templates`
Recherche des templates par nom.

**Parametres:**
- `query` (requis): Terme de recherche
- `limit` (optionnel): Nombre max de resultats (defaut: 10)

### `create_meme`
Cree un meme a partir d'un template ID.

**Parametres:**
- `template_id` (requis): ID du template imgflip
- `texts` (requis): Tableau de textes pour chaque zone
- `font` (optionnel): Police (defaut: impact)
- `max_font_size` (optionnel): Taille max de police en pixels

### `quick_meme`
Cree un meme rapidement en recherchant par nom.

**Parametres:**
- `template_name` (requis): Nom du meme (ex: "Drake", "Distracted Boyfriend")
- `texts` (requis): Tableau de textes
- `font` (optionnel): Police

## Exemples d'utilisation

Une fois le serveur configure, vous pouvez demander a Claude:

- "Cree un meme Drake avec 'Utiliser Photoshop' et 'Utiliser imgflip MCP'"
- "Fais moi un meme Distracted Boyfriend"
- "Liste les memes disponibles"
- "Cherche un meme avec 'button'"

## License

MIT
