# Bildskalare 780 x 520

En statisk GitHub Pages-app som skalar en uppladdad bild till `780 x 520` pixlar och skapar tre PNG-filer:

- `AgriFood_Fokus20261.png`: hela bilden, `780 x 520`
- `AgriFood_Fokus20261_1.png`: de översta `390` pixlarna
- `AgriFood_Fokus20261_2.png`: de nedersta `130` pixlarna med ett vitt lager på 10 procent opacitet

Det vita lagret på nederdelen kan justeras i appen med ett reglage innan bilden laddas ner.

## Kör lokalt

Starta en statisk server i repo-roten:

```bash
python3 -m http.server 8000
```

Öppna sedan `http://localhost:8000`.

## Publicera med GitHub Pages

1. Lägg filerna i ett GitHub-repo.
2. Gå till **Settings** -> **Pages**.
3. Välj branch, exempelvis `main`.
4. Välj `/ (root)` som publiceringsmapp.
5. Spara.

Appen kräver inget byggsteg och inga externa beroenden.
