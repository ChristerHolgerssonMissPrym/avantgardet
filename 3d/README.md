# 3D-modell av plan 3, Norra Hamngatan 14

Hela våningen (Nordstaden 11:1, plan 3) byggd i Blender utifrån planritningen.

- **plan3_nh14.blend**: öppna i Blender 4.x. Planritningen ligger som dold referens under modellen.
- **bilder/**: renderingar: översikt, ovanifrån, uthyrda rum, mitten, och inifrån 309, 318, hallen 312 och köket 315.
- Uthyrda rum (309 Salong/Grevinnans kammare, 318, 324, 325) har guldfärgade rumsnummer.

## Rummen enligt Christers foton

- **309 Salong / Grevinnans kammare**: mörk ekparkett, mönstrad matta, skrivbord med gröna bankirlampor, röda fåtöljer, grågröna spegeldörrar, ljust grågröna väggar.
- **318**: öppen spis med marmoromfattning och stor förgylld spegel, stor matta, vita skrivbord.
- **312 hallen vid första entrén**: grågröna väggar, två vita soffor, äggstol, klotlampor, olivträd.
- **315 "köket"** (konferensrummet): långt marmorbord, beige stolar, Marshall-förstärkare, beige väggar.
- **313 pentry**: köksbänk, kylskåp och den lysande Matic Tribe-skylten.
- **317 badrum vid entrén**: schackrutigt golv.
- **302 andra entrén**: flipperspelet.
- **324 och 325** (Matic Tribe och Pixpax): linoleumgolv och ljusgula väggar.
- Övriga rum: ekparkett och ljusa väggar. Möblerna är enkla volymer, inte exakta kopior.

## Så byggs den

1. `extract.py` läser `planritning.jpg`, hittar väggar (grått/mörkt i ritningen), dörr- och fönsteröppningar.
2. `export.py` räknar om till meter (33,1 px/m, från skalstocken i den detaljerade ritningen) och skriver `plan3.json`.
   Rumsnummer och textlägen finns i `rooms.py`.
3. `bygg_plan3.py` bygger modellen i Blender:

```
blender --background --python bygg_plan3.py -- plan3.json planritning.jpg .
RENDER=all blender --background --python bygg_plan3.py -- plan3.json planritning.jpg .   # även bilder
```

Takhöjd 3,2 m, fönsterbröstning 0,8 m, dörrar 2,2 m (antaganden, ändras överst i skriptet).
Måtten är tolkade ur en bildritning och stämmer på ungefär en decimeter. Rum 324 är delat i två
enligt den detaljerade ritningen (324 är västra halvan).
