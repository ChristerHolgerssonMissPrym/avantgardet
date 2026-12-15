ROOMS = [  # nummer, namn, x, y (pixel i planritning.jpg, ungefär vid rumstexten)
("355","KONTOR",320,140),("357","WC",222,150),("356","DU",262,150),("354","",262,192),
("353","KONTOR",320,262),("352","",268,262),("349","KONTOR",95,275),("342","HALL",185,270),
("348","KONTOR",100,378),("351","KONTOR",395,422),("347","KONTOR",105,485),("350","KONTOR",400,522),
("346","KONTOR",110,595),("343","KORRIDOR",222,595),("341","KOPIERING",310,598),("336","KONTOR",480,598),
("335","KONTOR",630,598),("328","ENTRÉ/KPR",748,615),("330","KPR",870,597),("331","",893,478),
("333","WC",935,478),("332","WC",935,515),("317","WC",950,565),("316","",952,600),
("315","PAUSRUM",1000,480),("314","",1000,575),("313","PENTRY",1165,585),("312","RECEPTION",1290,585),
("311","VÄNTRUM",1400,515),("301","TRAPPHALL",1510,520),("302","ENTRÉ",1500,598),("303","PASS",1620,585),
("304","SALONG",1720,585),("305","SALONG",1700,290),("306","SALONG",1700,120),("307","KÖK",1560,228),
("310","KORRIDOR",1290,668),("308","PASSAGE",1520,710),("309","RUM",1520,775),("318","SAMMANTRÄDESRUM",1300,730),
("345","KONTOR",115,698),("344","KONFERENS",130,800),("340","KONTOR",310,800),("339","KONTOR",420,800),
("327","KONTOR",535,800),("326","KONTOR",640,800),("325","KONTOR",755,800),("324","KONTOR",870,800),
("321","KONTOR",1055,800),("320","KONTOR",1150,800),("322","KORRIDOR",750,745),("319","KORRIDOR",1055,745),
("334","FRD",830,540),("—","TRAPPA B",740,400),("—","TRAPPA A",1510,330),("—","TRAPPA C",100,215),
("—","STÄDFÖRRÅD",880,655),
]
RENTED = {"309","318","324","325"}
NICKNAMES = {"309":"SALONG\nGREVINNANS KAMMARE"}

# Zoner (pixelrektanglar x0,y0,x1,y1 i planritning.jpg) för rum vars golv/väggar/möbler
# beskrivs i Christers foton. Uthyrda rum tar sin form från ritningen i stället.
ZONES = {
    "313": (1112, 560, 1235, 635),   # pentry/köket med Matic Tribe-skylten
    "315": (975, 455, 1110, 690),    # "köket" = konferensrummet med smidesgaller
    "312": (1240, 558, 1590, 692),   # hallen vid första entrén (lounge)
    "317": (920, 548, 970, 585),     # badrum vid entrén (schackrutigt golv)
    "302": (1480, 558, 1600, 640),   # andra entrén, flipperspelet
    "318": (1230, 706, 1480, 905),   # sammanträdesrummet (utan smala passagen väster om)
}
POINTS = {"eldstad318": (1240, 798)}
