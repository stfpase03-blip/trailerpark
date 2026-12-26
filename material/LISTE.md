# Neues Material für das Spiel

Übersichtsbild: `VORSCHAU.jpg`. Nur Rohmaterial, noch nichts davon ist im Spiel eingebaut. Doppelte Dateien sind aussortiert.
Die Dateien sind Originale. Vor dem Einbau fürs Handy Texturen verkleinern (z. B. 512 px, wie in tools/nature.py).

## Herkunft
- Fast alles stammt von Quaternius (https://quaternius.com), außer fahrzeuge-kenney/ (Kenney, https://kenney.nl) und wohnwagen/ (mint.gg). natur/ und figuren/: CC0, Lizenzdatei liegt bei.
- Alle übrigen Quaternius-Ordner: aus den Original-Paketen von Quaternius in seinem Google Drive (Ultimate Textured Building, Ultimate Animated Animals, Ultimate House Interior, Furniture 2017 und 2019, Realistic Car, Posed Background Characters). Beim Gebäudepaket liegt CC0 bei (gebaeude/LIZENZ.txt). Seine Pakete sind auf opengameart.org als CC0 gelistet.

## wohnwagen/ (GLB, von mint.gg, CC0, KI-generiert)
Schon fürs Handy verkleinert: je rund 5.500 Dreiecke (open-utility-trailer 7.700), Texturen 512 px, etwa 0,4 bis 0,6 MB. Einheit ist Meter (Größen geschätzt), Boden bei y=0, Mitte im Ursprung. Übersicht: `wohnwagen/VORSCHAU.png`.
Jedes Modell ist ein einziges Teil: Räder drehen sich nicht, Türen gehen nicht auf, kein Innenraum vorgesehen. Lkw und Auflieger sind fest verbunden. Für fahrbare Autos besser fahrzeuge-kenney/ nehmen.

- mobile-home-trailer: Mobile Home mit Holztreppe, das typische Trailerpark-Haus (10 m)
- travel-trailer-camper: weißer Wohnwagen (5,5 m)
- silver-retro-camper-trailer: silberner Retro-Wohnwagen (5 m)
- teardrop-camper-trailer: kleiner runder Wohnwagen (3,5 m)
- rv-motorhome: großes Wohnmobil (7 m)
- single-cab-pickup-truck: weißer Pick-up (5 m)
- semi-truck-with-trailer: roter Lkw mit Anhänger (13 m)
- open-utility-trailer: offener Anhänger (3,5 m), Gitter an den Seiten sind schon im Original etwas ausgefranst

Quelle: https://mint.gg/free-3d-models/ + Dateiname ohne .glb

## gebaeude/ (FBX, ohne Animation)
Zahl vorne = Stockwerke. Varianten mit `_Base` sind leer, ohne Türen und Fenster, zum Selbstgestalten mit gebaeude-teile/.

**Farbbilder:** 12 Farbpaletten `gebaeude/Texture_*.png` (32x32), jede ist eine andere Hausfarbe. `Texture_Signs` ist für Schilder, `Texture_Casino` für das Casino-Schild gedacht (dem Namen nach). Sie passen auf alle Modelle in gebaeude/ und gebaeude-teile/. Die FBX verweisen nicht selbst darauf: als `map` am Material `Texture` setzen, Materialfarbe auf Weiß, NearestFilter, keine Mipmaps, sRGB.

1Story, 1Story_Base, 1Story_GableRoof, 1Story_GableRoof_Base, 1Story_RoundRoof, 1Story_RoundRoof_Base, 1Story_Sign, 1Story_Sign_Base, 2Story, 2Story_2, 2Story_Balcony, 2Story_Base, 2Story_Center, 2Story_Center_Base, 2Story_Columns, 2Story_Columns_Base, 2Story_Double, 2Story_GableRoof, 2Story_GableRoof_Base, 2Story_RoundRoof, 2Story_RoundRoof_Base, 2Story_Sidehouse, 2Story_Sidehouse_Base, 2Story_Sign, 2Story_Sign_Base, 2Story_Slim, 2Story_Slim_Base, 2Story_Stairs, 2Story_Wide, 2Story_Wide_2Doors, 2Story_Wide_2Doors_Base, 2Story_Wide_Base, 3Story_Balcony, 3Story_Base, 3Story_Slim, 3Story_Slim_Base, 3Story_Small, 4Story, 4Story_Center, 4Story_Center_Base, 4Story_Wide_2Doors, 4Story_Wide_2Doors_Base, 4Story_Wide_2Doors_Roof, 6Story_Stack

## gebaeude-teile/ (FBX)
Türen, Fenster, Schilder, Balkon, Treppen, Rohre, Klimageräte, Ziegel.

AC_Unit, AC_Unitx4, Balcony, Bricks_Half, Bricks_Large, Bricks_LeftStraight, Bricks_RightStraight, Bricks_Single, Bricks_Small, CasinoSign, Door1_2, Door2_2, Door3_2, Door4, Door5, Door_Window, Door_Window2, Pipe_L, Pipe_Straight, Pipe_Straight_Short, Sign_Bakery, Sign_Barbershop, Sign_Bookshop, Sign_Hardware, Sign_Pharmacy, Staircase, Stairs_Roof, Window, Window_Double, Window_Double_Roof, Window_Roof

## gebaeude-umfaerbbar/ (FBX, `_Mat`)
Gleiche Form wie das Haus ohne `_Mat` in gebaeude/. Hier hat jedes Bauteil ein eigenes Material (Main = Wand, Bricks, Wood, Glass, RoofBricks usw.), man kann also Wände, Türen und Dach einzeln umfärben. Kein Farbbild nötig. Pro Haustyp nur eine der beiden Varianten einbauen.

1Story_GableRoof_Mat, 1Story_Mat, 1Story_RoundRoof_Mat, 1Story_Sign_Mat, 2Story_2_Mat, 2Story_Balcony_Mat, 2Story_Center_Mat, 2Story_Columns_Mat, 2Story_Double_Mat, 2Story_GableRoof_Mat, 2Story_Mat, 2Story_RoundRoof_Mat, 2Story_Sidehouse_Mat, 2Story_Sign_Mat, 2Story_Slim_Mat, 2Story_Stairs_Mat, 2Story_Wide_2Doors_Mat, 2Story_Wide_Mat, 3Story_Balcony_Mat, 3Story_Slim_Mat, 3Story_Small_Mat, 4Story_Center_Mat, 4Story_Mat, 4Story_Wide_2Doors_Mat, 4Story_Wide_2Doors_Roof_Mat, 6Story_Stack_Mat

## moebel/ (FBX, Farben stecken im Material)
**Achtung Farben:** Die Möbel sowie gebaeude-umfaerbbar/ wirken mit dem three.js FBXLoader zu dunkel. Vermutlich stehen die Farben linear in der Datei. Abhilfe: `material.color.convertLinearToSRGB()` nach dem Laden ausprobieren und optisch prüfen.

**moebel/bad** (Bad): Bathroom_Bathtub, Bathroom_Mirror1, Bathroom_Mirror2, Bathroom_Shower1, Bathroom_Sink, Bathroom_Toilet, Bathroom_Toilet2, Bathroom_ToiletPaper, Bathroom_ToiletPaperPile, Bathroom_Towel, Bathroom_WashingMachine

**moebel/kueche** (Küche und Geschirr): Fork, Kitchen_1Drawers, Kitchen_2Drawers, Kitchen_3Drawers, Kitchen_Cabinet1, Kitchen_Cabinet2, Kitchen_CabinetSmall, Kitchen_Fridge, Kitchen_Oven, Kitchen_Oven_Large, Kitchen_Sink, Knife, Plate_1, Plate_2, Plate_3, Spoon

**moebel/schlafzimmer** (Betten, Kommoden, Nachttische): Bed_Bunk, Bed_King, Bed_Single, Drawer_1, Drawer_2, Drawer_3, Drawer_4, Drawer_5, NightStand_1, NightStand_2, NightStand_3

**moebel/wohnzimmer** (Sofas, Stühle, Tische, Regale, Teppiche, Kamin): Bookshelf, Carpet_1, Carpet_2, Carpet_Round, Chair_1, Chair_2, Chair_3, Chair_4, Couch_L, Couch_Large1, Couch_Large2, Couch_Large3, Couch_Medium1, Couch_Medium2, Couch_Small1, Couch_Small2, Fireplace, Shelf_1, Shelf_2, Shelf_Large, Shelf_Small1, Shelf_Small2, Shelf_Small3, Stool, Table_RoundLarge, Table_RoundSmall, Table_RoundSmall2

**moebel/lampen** (Lampen): Light_Ceiling1, Light_Ceiling2, Light_Ceiling3, Light_Ceiling4, Light_Ceiling5, Light_Ceiling6, Light_CeilingSingle, Light_Chandelier, Light_Cube, Light_Cube2, Light_Desk, Light_Floor1, Light_Floor2, Light_Floor3, Light_Floor4, Light_Icosahedron, Light_Icosahedron2, Light_Small, Light_Stand1, Light_Stand2

**moebel/deko** (Zimmerpflanzen, Mülleimer): Houseplant_1, Houseplant_2, Houseplant_3, Houseplant_4, Houseplant_5, Houseplant_6, Houseplant_7, Houseplant_8, Trashcan_Cylindric, Trashcan_Green, Trashcan_Large, Trashcan_Small1, Trashcan_Small2

**moebel/fenster-tueren** (Türen, Fenster, Vorhänge für innen): Curtains_Double, Curtains_Single, Door_1, Door_2, Door_3, Door_4, Door_5, Door_6, Door_7, Door_8, Door_9, Door_Double, Window_Large1, Window_Large2, Window_Round1, Window_Round2, Window_Round3, Window_Small1, Window_Small2, Window_Small3

**moebel/saeulen** (Säulen): Column_Round1, Column_Round2, Column_Round3, Column_SquareBig, Column_SquareSmall

**moebel/serie-einfach** (Schlichte ältere Möbelserie. Kommt ohne Farben an (alles weiß), Farben selbst setzen): Bed, BedKing, BookCase, BookCaseBooks, BookCaseLarge, BookCaseLargeBooks, Chair, ChairCushioned, ChairHandle, Closet, Closet2, CoffeeTable, CoffeeTable2, Lamp, Lamp2, Plant, Sofa, SofaDouble, SofaLong, Stool, Table, Vase, Vase2

**moebel/serie-detailreich** (Feinere Möbelserie mit mehr Details): BedDouble, BedTwin, Bookcase, Bookcase_Books, Chair, Closet, Desk, Door1, Door2, Door3, NightStand, OfficeChair, ShortCloset, Sofa, Sofa2, Sofa3, Sofa_individual, Stool, Table, Table2

## fahrzeuge/ (FBX, Farben im Material)

Cop, NormalCar1, NormalCar2, SUV, SportsCar, SportsCar2, Taxi

## fahrzeuge-kenney/ (GLB, Kenney Car Kit 2.0, CC0)
Comic-Stil, rundlicher als fahrzeuge/ von Quaternius. Möglichst nicht beide Stile nebeneinander mischen. Räder sind eigene Teile und können sich drehen. Alle nutzen `Textures/colormap.png`, der Ordner muss daneben liegen.

Fahrzeuge: ambulance, delivery, delivery-flat, firetruck, garbage-truck, hatchback-sports, police, race, race-future, sedan, sedan-sports, suv, suv-luxury, taxi, tractor, tractor-police, tractor-shovel, truck, truck-flat, van

Kleinteile und Trümmer: box, cone, cone-flat, debris-bolt, debris-bumper, debris-door, debris-door-window, debris-drivetrain, debris-drivetrain-axle, debris-nut, debris-plate-a, debris-plate-b, debris-plate-small-a, debris-plate-small-b, debris-spoiler-a, debris-spoiler-b, debris-tire, wheel-dark, wheel-default, wheel-racing, wheel-tractor-back, wheel-tractor-dark-back, wheel-tractor-dark-front, wheel-tractor-front, wheel-truck

## menschen-posen/ (FBX, feste Posen ohne Skelett-Animation, gut als Passanten im Hintergrund)
Frisuren einzeln in menschen-posen/frisuren.

Mann: Male_LookingUp, Male_PickingUp, Male_Running, Male_Sitting, Male_Sitting_Cheering, Male_Standing, Male_Standing_CoveringEyes, Male_Standing_Hips, Male_Standing_Waving, Male_Walking

Frau: Female_LookingUp, Female_PickingUp, Female_Running, Female_Sitting, Female_Sitting_Cheering, Female_Standing, Female_Standing_CoveringEyes, Female_Standing_Hips, Female_Walking, Woman_Standing_Waving

Frisuren: Female_Hairstyle_1, Female_Hairstyle_2, Female_Hairstyle_3, Female_Hairstyle_4, Male_Hairstyle_1, Male_Hairstyle_2, Male_Hairstyle_3, Male_Hairstyle_4

## tiere/ (FBX, Skelett und Animationen, Farben stecken im Material)

- **Alpaca**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_toIdle, Walk
- **Bull**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Jump_toIdle, Walk
- **Cow**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Jump_toIdle, Walk
- **Deer**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_toIdle, Walk
- **Donkey**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_toIdle, Walk
- **Fox**: Attack, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_2_HeadLow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_ToIdle, Walk
- **Horse**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_toIdle, Walk
- **Horse_White**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_toIdle, Walk
- **Husky**: Attack, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_2_HeadLow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_ToIdle, Walk
- **ShibaInu**: Attack, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_2_HeadLow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_ToIdle, Walk
- **Stag**: Attack_Headbutt, Attack_Kick, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_Headlow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_toIdle, Walk
- **Wolf**: Attack, Death, Eating, Gallop, Gallop_Jump, Idle, Idle_2, Idle_2_HeadLow, Idle_HitReact_Left, Idle_HitReact_Right, Jump_ToIdle, Walk

## natur/ (glTF, Quaternius Stylized Nature MegaKit, CC0)
Die 14 Modelle, die schon in models/nature stecken, sind weggelassen.

Clover_1, Clover_2, CommonTree_1, CommonTree_2, CommonTree_4, DeadTree_1, DeadTree_2, DeadTree_3, DeadTree_4, DeadTree_5, Fern_1, Flower_3_Single, Flower_4_Single, Grass_Common_Tall, Grass_Wispy_Short, Mushroom_Common, Mushroom_Laetiporus, Pebble_Round_1, Pebble_Round_2, Pebble_Round_3, Pebble_Round_4, Pebble_Round_5, Pebble_Square_1, Pebble_Square_2, Pebble_Square_3, Pebble_Square_4, Pebble_Square_5, Pebble_Square_6, Petal_1, Petal_2, Petal_3, Petal_4, Petal_5, Pine_3, Pine_4, Plant_1, Plant_1_Big, Plant_7, Plant_7_Big, RockPath_Round_Small_1, RockPath_Round_Small_2, RockPath_Round_Small_3, RockPath_Round_Thin, RockPath_Round_Wide, RockPath_Square_Small_1, RockPath_Square_Small_2, RockPath_Square_Small_3, RockPath_Square_Thin, RockPath_Square_Wide, TwistedTree_1, TwistedTree_2, TwistedTree_3, TwistedTree_4, TwistedTree_5

## figuren/ (glTF, Quaternius Universal Base Characters, CC0)
Zwei Körper mit Skelett, ohne Animationen. Haare, Bart und Augenbrauen hängen am Kopfknochen. Haut: im Modell dunkel verknüpft, helle Variante als `*_Light*` dabei.

Eyebrows_Female, Eyebrows_Regular, Hair_Beard, Hair_Buns, Hair_Buzzed, Hair_BuzzedFemale, Hair_Long, Hair_SimpleParted, Superhero_Female_FullBody, Superhero_Male_FullBody
