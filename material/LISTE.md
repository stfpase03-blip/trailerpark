# Neues Material für das Spiel

Nur Rohmaterial, noch nichts davon ist im Spiel eingebaut. Doppelte Dateien sind aussortiert.
Die Dateien sind Originale. Vor dem Einbau fürs Handy Texturen verkleinern (z. B. 512 px, wie in tools/nature.py).

## Herkunft
- Alles stammt von Quaternius (https://quaternius.com). natur/ und figuren/: CC0, Lizenzdatei liegt bei.
- gebaeude*/ und tiere/: Herkunft Quaternius laut Angabe des Besitzers. Seine Gebäude- und Tierpakete sind auf opengameart.org als CC0 gelistet; das genaue Paket ist nicht geprüft.

## gebaeude/ (FBX, ohne Animation)
Zahl vorne = Stockwerke. Varianten mit `_Base` sind leer, ohne Türen und Fenster, zum Selbstgestalten mit gebaeude-teile/.

**Farbbild:** `gebaeude/Texture_Yellow.png` (32x32 Farbpalette) gilt für alle Modelle in gebaeude/ und gebaeude-teile/. Die FBX verweisen nicht selbst darauf: als `map` am Material `Texture` setzen, Materialfarbe auf Weiß, NearestFilter, keine Mipmaps, sRGB. Andere Hausfarben: Palette umfärben.

1Story, 1Story_Base, 1Story_GableRoof, 1Story_GableRoof_Base, 1Story_RoundRoof, 1Story_RoundRoof_Base, 1Story_Sign, 1Story_Sign_Base, 2Story, 2Story_2, 2Story_Balcony, 2Story_Base, 2Story_Center, 2Story_Center_Base, 2Story_Columns, 2Story_Columns_Base, 2Story_Double, 2Story_GableRoof, 2Story_GableRoof_Base, 2Story_RoundRoof, 2Story_RoundRoof_Base, 2Story_Sidehouse, 2Story_Sidehouse_Base, 2Story_Sign, 2Story_Sign_Base, 2Story_Slim, 2Story_Slim_Base, 2Story_Stairs, 2Story_Wide, 2Story_Wide_2Doors, 2Story_Wide_2Doors_Base, 2Story_Wide_Base, 3Story_Balcony, 3Story_Base, 3Story_Slim, 3Story_Slim_Base, 3Story_Small, 4Story, 4Story_Center, 4Story_Center_Base, 4Story_Wide_2Doors, 4Story_Wide_2Doors_Base, 4Story_Wide_2Doors_Roof, 6Story_Stack

## gebaeude-teile/ (FBX)
Türen, Fenster, Schilder, Balkon, Treppen, Rohre, Klimageräte, Ziegel.

AC_Unit, AC_Unitx4, Balcony, Bricks_Half, Bricks_Large, Bricks_LeftStraight, Bricks_RightStraight, Bricks_Single, Bricks_Small, CasinoSign, Door1_2, Door2_2, Door3_2, Door4, Door5, Door_Window, Door_Window2, Pipe_L, Pipe_Straight, Pipe_Straight_Short, Sign_Bakery, Sign_Barbershop, Sign_Bookshop, Sign_Hardware, Sign_Pharmacy, Staircase, Stairs_Roof, Window, Window_Double, Window_Double_Roof, Window_Roof

## gebaeude-umfaerbbar/ (FBX, `_Mat`)
Gleiche Form wie das Haus ohne `_Mat` in gebaeude/. Hier hat jedes Bauteil ein eigenes Material (Main = Wand, Bricks, Wood, Glass, RoofBricks usw.), man kann also Wände, Türen und Dach einzeln umfärben. Kein Farbbild nötig. Pro Haustyp nur eine der beiden Varianten einbauen.

1Story_GableRoof_Mat, 1Story_Mat, 1Story_RoundRoof_Mat, 1Story_Sign_Mat, 2Story_2_Mat, 2Story_Balcony_Mat, 2Story_Wide_Mat, 3Story_Balcony_Mat, 3Story_Slim_Mat, 3Story_Small_Mat, 4Story_Center_Mat, 4Story_Mat, 4Story_Wide_2Doors_Roof_Mat, 6Story_Stack_Mat

## moebel/bad/ (FBX, Farben stecken im Material, kein Farbbild nötig)

Bathroom_Bathtub, Bathroom_Mirror1, Bathroom_Mirror2, Bathroom_Shower1, Bathroom_Sink, Bathroom_Toilet, Bathroom_Toilet2, Bathroom_ToiletPaper, Bathroom_ToiletPaperPile, Bathroom_Towel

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

## natur/ (glTF, Quaternius Stylized Nature MegaKit, CC0)
Die 14 Modelle, die schon in models/nature stecken, sind weggelassen.

Clover_1, Clover_2, CommonTree_1, CommonTree_2, CommonTree_4, DeadTree_1, DeadTree_2, DeadTree_3, DeadTree_4, DeadTree_5, Fern_1, Flower_3_Single, Flower_4_Single, Grass_Common_Tall, Grass_Wispy_Short, Mushroom_Common, Mushroom_Laetiporus, Pebble_Round_1, Pebble_Round_2, Pebble_Round_3, Pebble_Round_4, Pebble_Round_5, Pebble_Square_1, Pebble_Square_2, Pebble_Square_3, Pebble_Square_4, Pebble_Square_5, Pebble_Square_6, Petal_1, Petal_2, Petal_3, Petal_4, Petal_5, Pine_3, Pine_4, Plant_1, Plant_1_Big, Plant_7, Plant_7_Big, RockPath_Round_Small_1, RockPath_Round_Small_2, RockPath_Round_Small_3, RockPath_Round_Thin, RockPath_Round_Wide, RockPath_Square_Small_1, RockPath_Square_Small_2, RockPath_Square_Small_3, RockPath_Square_Thin, RockPath_Square_Wide, TwistedTree_1, TwistedTree_2, TwistedTree_3, TwistedTree_4, TwistedTree_5

## figuren/ (glTF, Quaternius Universal Base Characters, CC0)
Zwei Körper mit Skelett, ohne Animationen. Haare, Bart und Augenbrauen hängen am Kopfknochen. Haut: im Modell dunkel verknüpft, helle Variante als `*_Light*` dabei.

Eyebrows_Female, Eyebrows_Regular, Hair_Beard, Hair_Buns, Hair_Buzzed, Hair_BuzzedFemale, Hair_Long, Hair_SimpleParted, Superhero_Female_FullBody, Superhero_Male_FullBody
