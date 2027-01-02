/**
 * Les 211 associations membres de la FIFA et leur confédération (inside.fifa.com/associations, janvier 2027). L'ordre est
 * figé : le rang d'une association entre dans l'identifiant des joueurs créés pour elle. Un ajout se fait à la fin.
 */
const LISTE = `AFG|AFC|Afghanistan
AIA|CONCACAF|Anguilla
ALB|UEFA|Albanie
ALG|CAF|Algérie
AND|UEFA|Andorre
ANG|CAF|Angola
ARG|CONMEBOL|Argentine
ARM|UEFA|Arménie
ARU|CONCACAF|Aruba
ASA|OFC|Samoa américaines
ATG|CONCACAF|Antigua-et-Barbuda
AUS|AFC|Australie
AUT|UEFA|Autriche
AZE|UEFA|Azerbaïdjan
BAH|CONCACAF|Bahamas
BAN|AFC|Bangladesh
BDI|CAF|Burundi
BEL|UEFA|Belgique
BEN|CAF|Bénin
BER|CONCACAF|Bermudes
BFA|CAF|Burkina Faso
BHR|AFC|Bahreïn
BHU|AFC|Bhoutan
BIH|UEFA|Bosnie-Herzégovine
BLR|UEFA|Biélorussie
BLZ|CONCACAF|Belize
BOL|CONMEBOL|Bolivie
BOT|CAF|Botswana
BRA|CONMEBOL|Brésil
BRB|CONCACAF|Barbade
BRU|AFC|Brunei
BUL|UEFA|Bulgarie
CAM|AFC|Cambodge
CAN|CONCACAF|Canada
CAY|CONCACAF|Îles Caïmans
CGO|CAF|Congo
CHA|CAF|Tchad
CHI|CONMEBOL|Chili
CHN|AFC|Chine
CIV|CAF|Côte d'Ivoire
CMR|CAF|Cameroun
COD|CAF|RD Congo
COK|OFC|Îles Cook
COL|CONMEBOL|Colombie
COM|CAF|Comores
CPV|CAF|Cap-Vert
CRC|CONCACAF|Costa Rica
CRO|UEFA|Croatie
CTA|CAF|République centrafricaine
CUB|CONCACAF|Cuba
CUW|CONCACAF|Curaçao
CYP|UEFA|Chypre
CZE|UEFA|Tchéquie
DEN|UEFA|Danemark
DJI|CAF|Djibouti
DMA|CONCACAF|Dominique
DOM|CONCACAF|République dominicaine
ECU|CONMEBOL|Équateur
EGY|CAF|Égypte
ENG|UEFA|Angleterre
EQG|CAF|Guinée équatoriale
ERI|CAF|Érythrée
ESP|UEFA|Espagne
EST|UEFA|Estonie
ETH|CAF|Éthiopie
FIJ|OFC|Fidji
FIN|UEFA|Finlande
FRA|UEFA|France
FRO|UEFA|Îles Féroé
GAB|CAF|Gabon
GAM|CAF|Gambie
GEO|UEFA|Géorgie
GER|UEFA|Allemagne
GHA|CAF|Ghana
GIB|UEFA|Gibraltar
GNB|CAF|Guinée-Bissau
GRE|UEFA|Grèce
GRN|CONCACAF|Grenade
GUA|CONCACAF|Guatemala
GUI|CAF|Guinée
GUM|AFC|Guam
GUY|CONCACAF|Guyana
HAI|CONCACAF|Haïti
HKG|AFC|Hong Kong
HON|CONCACAF|Honduras
HUN|UEFA|Hongrie
IDN|AFC|Indonésie
IND|AFC|Inde
IRL|UEFA|Irlande
IRN|AFC|Iran
IRQ|AFC|Irak
ISL|UEFA|Islande
ISR|UEFA|Israël
ITA|UEFA|Italie
JAM|CONCACAF|Jamaïque
JOR|AFC|Jordanie
JPN|AFC|Japon
KAZ|UEFA|Kazakhstan
KEN|CAF|Kenya
KGZ|AFC|Kirghizistan
KOR|AFC|Corée du Sud
KOS|UEFA|Kosovo
KSA|AFC|Arabie saoudite
KUW|AFC|Koweït
LAO|AFC|Laos
LBN|AFC|Liban
LBR|CAF|Liberia
LBY|CAF|Libye
LCA|CONCACAF|Sainte-Lucie
LES|CAF|Lesotho
LIE|UEFA|Liechtenstein
LTU|UEFA|Lituanie
LUX|UEFA|Luxembourg
LVA|UEFA|Lettonie
MAC|AFC|Macao
MAD|CAF|Madagascar
MAR|CAF|Maroc
MAS|AFC|Malaisie
MDA|UEFA|Moldavie
MDV|AFC|Maldives
MEX|CONCACAF|Mexique
MKD|UEFA|Macédoine du Nord
MLI|CAF|Mali
MLT|UEFA|Malte
MNE|UEFA|Monténégro
MNG|AFC|Mongolie
MOZ|CAF|Mozambique
MRI|CAF|Maurice
MSR|CONCACAF|Montserrat
MTN|CAF|Mauritanie
MWI|CAF|Malawi
MYA|AFC|Birmanie
NAM|CAF|Namibie
NCA|CONCACAF|Nicaragua
NCL|OFC|Nouvelle-Calédonie
NED|UEFA|Pays-Bas
NEP|AFC|Népal
NGA|CAF|Nigeria
NIG|CAF|Niger
NIR|UEFA|Irlande du Nord
NOR|UEFA|Norvège
NZL|OFC|Nouvelle-Zélande
OMA|AFC|Oman
PAK|AFC|Pakistan
PAN|CONCACAF|Panama
PAR|CONMEBOL|Paraguay
PER|CONMEBOL|Pérou
PHI|AFC|Philippines
PLE|AFC|Palestine
PNG|OFC|Papouasie-Nouvelle-Guinée
POL|UEFA|Pologne
POR|UEFA|Portugal
PRK|AFC|Corée du Nord
PUR|CONCACAF|Porto Rico
QAT|AFC|Qatar
ROU|UEFA|Roumanie
RSA|CAF|Afrique du Sud
RUS|UEFA|Russie
RWA|CAF|Rwanda
SAM|OFC|Samoa
SCO|UEFA|Écosse
SDN|CAF|Soudan
SEN|CAF|Sénégal
SEY|CAF|Seychelles
SGP|AFC|Singapour
SKN|CONCACAF|Saint-Christophe-et-Niévès
SLE|CAF|Sierra Leone
SLV|CONCACAF|Salvador
SMR|UEFA|Saint-Marin
SOL|OFC|Îles Salomon
SOM|CAF|Somalie
SRB|UEFA|Serbie
SRI|AFC|Sri Lanka
SSD|CAF|Soudan du Sud
STP|CAF|Sao Tomé-et-Principe
SUI|UEFA|Suisse
SUR|CONCACAF|Suriname
SVK|UEFA|Slovaquie
SVN|UEFA|Slovénie
SWE|UEFA|Suède
SWZ|CAF|Eswatini
SYR|AFC|Syrie
TAH|OFC|Tahiti
TAN|CAF|Tanzanie
TCA|CONCACAF|Îles Turques-et-Caïques
TGA|OFC|Tonga
THA|AFC|Thaïlande
TJK|AFC|Tadjikistan
TKM|AFC|Turkménistan
TLS|AFC|Timor oriental
TOG|CAF|Togo
TPE|AFC|Taïwan
TRI|CONCACAF|Trinité-et-Tobago
TUN|CAF|Tunisie
TUR|UEFA|Turquie
UAE|AFC|Émirats arabes unis
UGA|CAF|Ouganda
UKR|UEFA|Ukraine
URU|CONMEBOL|Uruguay
USA|CONCACAF|États-Unis
UZB|AFC|Ouzbékistan
VAN|OFC|Vanuatu
VEN|CONMEBOL|Venezuela
VGB|CONCACAF|Îles Vierges britanniques
VIE|AFC|Viêt Nam
VIN|CONCACAF|Saint-Vincent-et-les-Grenadines
VIR|CONCACAF|Îles Vierges américaines
WAL|UEFA|Pays de Galles
YEM|AFC|Yémen
ZAM|CAF|Zambie
ZIM|CAF|Zimbabwe`;
export const ASSOCIATIONS = LISTE.split('\n').map((l) => {
  const [code, zone, nom] = l.split('|');
  return { code, zone, nom };
});
export const ZONES = {
  UEFA: 'Europe',
  CAF: 'Afrique',
  AFC: 'Asie',
  CONCACAF: 'Amérique du Nord, centrale et Caraïbes',
  CONMEBOL: 'Amérique du Sud',
  OFC: 'Océanie',
};
export const NATION = new Map(ASSOCIATIONS.map((a, i) => [a.code, { ...a, rang: i + 1 }]));
