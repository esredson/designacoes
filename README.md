# Smart Assignments

An Android app that hands out the congregation's support assignments (Indicador, Volante, Áudio/vídeo). It reads who already has a part in each meeting from the midweek PDF and the weekend image, and spreads the assignments fairly around that.

Everything happens on the phone. The app has no internet permission.

## How it works

1. **Attach** the midweek PDF, the weekend image, or both.
2. **Extract**: the app reads the dates and the roles in the files.
3. **Check** what was read. Dates and names can be changed, and dates or roles added or removed. A date can be marked as having no meeting, with a reason that is printed.
4. **Generate** the assignments.
5. **Review** them in a table and change what you like.
6. **Export** to PDF. The PDF is made on the spot and saved where you choose.

The start screen also leads to the configuration (people, what each can do, how often, recurring roles, how many people each assignment takes per meeting, import and export) and to previous schedules. Importing accepts the `config.json` of the earlier Python version.

The interface is in English or Portuguese, chosen with the flag on every screen. Role names, the files read and the printed schedule are in Portuguese.

## Overlaps

| Kind | Roles | What happens |
| --- | --- | --- |
| Avoidable | Faça seu Melhor no Ministério, Oração final | Used only if the day cannot be covered otherwise. Reported in the review, and marked with an asterisk and a note in the PDF |
| Prohibited | The other roles | Never generated. If nobody is left, the assignment stays open and is reported |

Oração inicial and Oração final do not clash with Volante.

## Fixed definitions

They are JSON files in `src/definitions/`: roles, collisions, frequencies, balancing settings, the words looked for in the files, and the words printed in the PDF.

## Balancing

Simulated annealing, as in the Python version, with the same three scores: spacing between a person's assignments, variety among them (counted per place, since Volante has two), and workload weighted by frequency. It now runs 24 times from different starting points and keeps the best result.

## Building

Needs Node 22.

```bash
npm install
npm run dev     # in the browser
npm test
npm run build   # interface, into dist/
```

For the APK, after `npm run build`, either:

- open the `android/` folder in Android Studio and run it, or
- on Debian or Ubuntu, run `npm run apk`. `scripts/build-apk.sh` lists the packages it needs.

Both sign with `android/debug.keystore`, a shared test key, so that new versions install over old ones. Use a private key to publish the app.

## Privacy

This repository is public. Configurations, schedules and source files with real names must stay out of it. The names in `tests/` are made up.

## Code

- `src/domain/`: people, dates, overlaps, generation
- `src/extraction/`: PDF text (pdf.js) and image reading (Tesseract), and the parsers for both
- `src/pdf/`: the printed schedule
- `src/ui/`: the screens
- `android/`: a small native shell that shows the interface, opens files and saves them
