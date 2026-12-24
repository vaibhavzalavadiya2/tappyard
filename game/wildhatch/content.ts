export const elements = ['Fire','Ice','Lightning','Poison','Stone','Shadow Flame']
export const colors = ['#ff641b','#65eaff','#ffe132','#98fb14','#ffd092','#cd70ff']
export const powers = ['Burn a group','Slow a push','Arc to three','Stop healing','Gain armor','Weaken one']
export const sources = ['Dragon','Mammoth','Storm spire','Scorpion','Golem','Chimera']
export const families = ['Flying diver','Armored charger','Fast skirmisher','Trap ambusher','Heavy support','Aerial guardian']
export const pairs = [[0,2],[1,5],[4,3],[7,6],[9,8],[11,10]]
export const pairFor = (a:number,b:number) => pairs.findIndex(([x,y])=>a===x&&b===y||b===x&&a===y)
export const hybrid = (pair:number,power:number)=> 12+pair*6+power
export const names = [
 'Solar Griffin','Frostwing','Thunderclaw','Venomwing','Titan Griffin','Eclipse Griffin',
 'Magma Ram','Glacierback','Stormhorn','Blightback','Bastion','Dusk Ram',
 'Cinderfang','Rimefang','Voltstalker','Plaguefang','Flintfang','Nightstalker',
 'Emberweb','Frostweaver','Sparkpounce','Viperstripe','Cragspinner','Gloomweaver',
 'Sunwarden','Snowwarden','Stormsage','Thornsage','Granite Sage','Voidwarden',
 'Pyrecrest','Wintercrown','Skybreaker','Briarwyrm','Mountain Crown','Starless Wyrm'
]
export const bosses=['Ancient Gorilla','Sand Scorpion','Frost Mammoth','Volcanic Dragon','Shadow Chimera']
export const regions=['Emerald Forest','Golden Desert','Frozen Kingdom','Lava Mountains','Shadow Empire']
export const lanes=['Top','Middle','Bottom']
export const skillNames=['Firestorm','Frost','Chain','Dive','Ward','Eclipse']
export function skill(id:number){
 const b=units[id]
 return b.family===0?skillNames[b.power]:['Blaze','Chill','Bolt','Venom','Guard','Hex'][b.power]+['',' rush',' dash',' trap',' hymn',' ray'][b.family]
}
function beast(name:string,role:string,cost:number,price:number,hp:number,damage:number,armor:number,
 speed:number,range:number,delay:number,trait:string,air=false,family=-1,power=-1){
 return {name,role,cost,price,hp,damage,armor,speed,range,delay,trait,air,family,power,
   windup:name==='Dragon'?23:Math.floor(delay*.32),sound:air?'sweep':range>10?'bolt':'hit',
   animation:air?'fly':'run',attack:range>10?'Ranged':air?'Dive':'Melee'}
}
export const units=[
 beast('Lion','Bite',3,90,158,37,2,8.5,7,29,'Strong single bite. Send behind a tank.'),
 beast('Turtle','Block',3,90,300,16,6,5.3,7,38,'Braces against frontal hits. Weak siege.'),
 beast('Eagle','Bypass',3,90,93,26,0,13,7,27,'Flies past guards to support. Avoid ranged fire.',true),
 beast('Scorpion','Sting',3,120,120,22,2,7,22,36,'Suppresses healing received for 2 seconds.'),
 beast('Wolf','Pack attack',2,150,90,18,0,13,6,23,'Gains 30% damage near a second Wolf.'),
 beast('Rhino','Charge',4,180,226,33,4,8,8,39,'Pushes once, then takes extra damage.'),
 beast('Spider','Snare',2,120,79,14,0,9,24,42,'Briefly slows ground units and grounds flyers.'),
 beast('Tiger','Leap',4,180,166,40,2,10,8,31,'Leaps for bonus damage on isolated prey.'),
 beast('Owl','Heal',3,150,134,10,1,6,24,35,'Heals injured allies. Vulnerable to dives.'),
 beast('Gorilla','Siege',5,210,282,54,5,5,9,48,'Slams nearby foes. Double siege damage.'),
 beast('Stag','Protect',3,150,145,17,2,7,20,36,'Shields a nearby ally periodically.'),
 beast('Dragon','Splash',5,240,165,39,2,7,23,58,'Slow aerial blasts damage clusters.',true),
 ...names.map((name,i)=>{
   const f=Math.floor(i/6),p=i%6
   return beast(name,families[f],[5,5,4,4,6,6][f],0,[196,279,137,151,255,192][f],
     [33,32,24,28,26,32][f],[2,6,1,2,4,2][f],[11,7,14,9,6,8][f],
     [8,8,7,21,22,25][f],[32,39,23,33,41,43][f],
     ['Dive past blockers','Push a blocker','Dash to prey','Snare a foe','Heal allies','Shield allies'][f]+' · '+powers[p],
     f===0||f===5,f,p)
 }),
 beast('Guard','Block',3,0,225,17,6,5.8,7,41,'Armored blocker'),
 ...bosses.map((n,i)=>beast(n,'Boss',0,0,510+75*i,26+i*2,4,3.6,i===3?20:9,50,'Resists control',i===3))
]
export const picture=(id:number)=>id<12?id:id===48?12:id>=49?[21,22,23,11,24][id-49]:
 id===12?14:id===15?15:13+id
export const path='/games/wildhatch/'
export const art=(id:number)=>path+picture(id)+'.webp'
export const formation:Record<string,number>={L:0,T:1,E:2,S:3,W:4,R:5,P:6,C:7,O:8,G:9,A:10,D:11,B:48}
export type Wave={tick:number,lane:number,id:number}
export type Forecast={tick:number,lane:number,power:number,damage:number}
export function stage(n:number,name:string,hint:string,budget:number,army:string,spells:string,spare=-1){
 const region=Math.floor((n-1)/6), boss=n%6===0?49+region:-1
 const waves:Wave[]=[], shots:Forecast[]=[]
 // Each token is seconds, lane (1–3), then a formation or element index.
 for(const token of army.split(' ')){
   const [time,group]=token.split(':')
   for(let i=1;i<group.length;i++)waves.push({tick:+time*30+1+33*(i-1),lane:+group[0]-1,id:formation[group[i]]})
 }
 for(const token of spells.split(' ')){
   const [time,code]=token.split(':')
   const power=+code[1]
   shots.push({tick:+time*30,lane:+code[0]-1,power,damage:+code.slice(2)||[160,95,105,70,115,140][power]})
 }
 return {n,name,hint,budget,region,boss,waves:waves.sort((a,b)=>a.tick-b.tick),shots,spare,reward:boss<0?100:180}
}
export const stages=[
 stage(1,'First Hatch','Burn the group or dive on the healer.',44,
 '0:2B 3:2O 6:2S 15:3W 19:1L 24:3B 29:2BE 36:1WW 43:3LS 51:2BO 58:1WE 66:3C 72:2G',
 '6:10 6:23 18:30 18:13 45:23'),
 stage(2,'Split Trail','Stop the outer packs or race down the middle.',48,
 '0:1WW 2:3WW 6:2T 10:2B 16:1S 21:3LC 29:2RO 35:1W 37:3W 44:2DS 52:1C 59:3G 66:2L 73:1W',
 '5:11 5:30 22:21 38:10 56:31',1),
 stage(3,'Stone Gate','Fly over the guard to reach the stingers.',51,
 '0:2BS 4:2O 9:3T 13:1P 17:3S 22:2RP 30:1CL 35:3T 41:2BS 47:1S 54:3G 62:2EO 71:1R',
 '5:24 5:13 19:33 34:14 52:23'),
 stage(4,'Storm Crossing','Chain through packs. Keep energy for the dragon.',54,
 '0:3WWW 6:1WW 9:2P 14:3D 20:2EE 25:1R 29:3W 32:2WW 39:1DS 47:3C 51:1W 57:2G 63:3D 70:1E',
 '5:32 5:11 17:21 32:12 47:31 61:22',2),
 stage(5,'False Opening','Hold the egg for the healer escort.',49,
 '0:1T 6:3W 10:2BO 13:2AS 18:3C 23:1LE 29:2GO 37:3T 41:1C 46:2LS 50:3E 58:1G 62:2R 71:3P',
 '4:1060 12:23 12:34 30:10 53:23'),
 stage(6,'Ancient Gorilla','Block the slam with Turtle. Rush the exposed giant.',48,
 '0:2B 4:1W 8:2O 12:3W 17:2P 23:1E 29:3CL 36:2S 40:1C 46:2OE 51:3P 55:1R 61:2B 68:1WW 75:3L',
 '5:10 5:23 14:24 29:14 44:34 59:24 74:14',0),
 stage(7,'Dune Runners','Watch for burrows behind your front line.',48,
 '0:3WW 3:1C 9:2T 13:3P 17:1LW 24:2R 30:3S 35:2EW 42:1BS 50:3C 55:1P 61:2G 70:3R',
 '5:32 7:10 24:21 43:33 62:14'),
 stage(8,'Amber Caravan','Save a blocker for the late rush.',52,
 '0:1TO 4:2WW 8:3E 14:1S 20:2C 25:3R 33:2WW 36:1A 42:1G 48:3WE 54:2S 60:1L 67:3WW 74:2E',
 '4:13 6:21 23:10 40:34 60:22',1),
 stage(9,'Glass Mirage','Chain the pack before the healer arrives.',51,
 '0:2WWW 5:2O 8:1S 12:3E 19:3C 24:1C 29:2R 35:1PO 41:3D 49:2C 56:1E 61:3WW 69:2G',
 '5:22 6:34 25:13 44:30 57:21'),
 stage(10,'Needle Pass','Webs ground Eagles. Send Lions first.',52,
 '0:1PW 2:3PP 7:2L 13:1E 18:2T 22:3G 27:1WW 34:2DW 42:1C 47:3E 53:2C 61:3W 68:1R 73:2S',
 '5:10 8:32 21:24 39:11 54:33',0),
 stage(11,'Sunken Palace','A slow siege protects the center Owl.',53,
 '0:2TO 2:1W 7:2G 11:3S 16:1C 22:3RW 30:1L 34:2P 39:3T 44:1D 51:2O 55:3L 60:1W 67:2C 73:3E',
 '6:23 6:14 19:31 34:20 55:12'),
 stage(12,'Sand Scorpion','Guard the burrow. Strike when the claws surface.',48,
 '0:3W 3:2L 8:1E 14:3P 18:2O 25:1T 30:3C 36:2W 43:1L 49:3S 55:1C 61:2T 65:3E 70:2W',
 '4:25 6:30 22:14 42:23 58:31',2),
 stage(13,'Winter Steps','Fly across ice to reach the Stag.',50,
 '0:1BA 4:3C 9:2E 15:1W 20:2G 25:3S 30:1R 37:3WW 43:2SO 50:3C 56:1P 62:2E 70:1C',
 '4:11 4:30 24:22 42:34 60:13'),
 stage(14,'Crystal Watch','Shields expire. Hit the other side first.',51,
 '0:3TA 5:1S 8:2W 13:1T 17:3L 23:2E 29:1C 34:3R 40:1P 45:2WO 52:3E 56:1L 63:2B 70:3G',
 '6:34 7:21 26:13 41:30 56:22',1),
 stage(15,'Snowblind','Aerial escorts punish unguarded paths.',54,
 '0:2EA 4:1W 8:3L 14:2C 18:3D 24:1P 29:2W 34:1C 39:3T 45:2D 52:3S 57:1R 64:2WW 71:3C',
 '5:20 5:12 21:31 40:23 59:14'),
 stage(16,'Frozen Lake','Dive on the Owl while the guard is frozen.',54,
 '0:3BO 4:1T 9:2PW 14:3W 19:1R 24:2S 30:3LE 37:1A 40:2G 48:3L 51:1C 58:2E 65:3W 71:1C',
 '4:33 6:11 20:20 39:32 55:14',2),
 stage(17,'Ivory Rampart','Break through before the second shield wave.',55,
 '0:1LA 2:2P 8:3T 13:2L 18:3C 24:1E 29:2R 32:3O 38:1T 42:3R 50:2SA 55:1W 59:3E 65:2G 73:1L',
 '5:14 5:32 24:21 39:13 57:30'),
 stage(18,'Frost Mammoth','Brace against the charge. Flyers avoid the tusks.',49,
 '0:2T 4:3P 10:1W 17:2A 23:1C 29:3E 34:2O 40:1B 45:3L 51:2P 56:3S 60:1E 66:2C 72:3R',
 '5:20 5:11 21:34 38:22 56:13',0),
 stage(19,'Cinder March','Avoid glowing ground with airborne units.',51,
 '0:3E 2:1LS 8:2W 13:3T 20:1W 25:2D 32:3R 38:1PP 44:3C 49:2E 56:1G 60:2C 69:3WL',
 '4:31 6:10 21:22 37:33 59:14'),
 stage(20,'Ember Flock','Web or intercept the upper flight.',54,
 '0:1EE 5:3T 10:2S 15:1P 21:3C 26:2E 30:1G 36:2B 40:3W 47:1D 54:2C 59:3R 65:1L 71:2P',
 '5:12 5:24 19:30 39:11 55:23',1),
 stage(21,'Ashfall','Wait for Poison to silence the escort.',55,
 '0:2L 4:1W 9:3GO 14:2E 20:1B 27:3S 32:2R 37:1EA 43:3L 49:2C 54:1W 61:3D 67:2P 74:1C',
 '4:2080 10:33 11:14 30:21 47:10 65:32'),
 stage(22,'Obsidian Gate','Keep the slow siege away from your fort.',56,
 '0:1G 3:2T 6:3WW 12:1O 17:2D 22:3P 28:1W 35:2L 39:3R 45:1C 53:3E 57:2G 64:1E 70:3LS',
 '6:13 6:32 22:24 42:30 57:11',2),
 stage(23,'Red Sky','Burn the escorts before they split.',56,
 '0:3EW 3:2EP 8:1C 15:3T 19:1W 24:2D 29:3E 36:1S 40:3G 46:2T 51:1C 58:2W 64:3C 69:1D',
 '4:30 5:21 22:14 40:32 57:23'),
 stage(24,'Volcanic Dragon','Follow the breath warning. Fight under its wings.',49,
 '0:1W 4:3S 9:2T 15:1P 21:3E 28:2O 34:3W 40:1L 46:2P 51:3C 57:1E 62:3L 69:2G 75:1W',
 '5:21 14:1090 29:3090 44:2090 59:1090 74:3090',0),
 stage(25,'Moonlit Ambush','Stop the healer or catch the curse.',54,
 '0:1CO 3:3E 9:2S 14:1P 19:3L 25:2T 31:3R 37:1E 43:2C 48:3W 54:1G 59:2O 65:3D 71:1E',
 '5:13 6:35 21:24 38:11 57:32'),
 stage(26,'Hollow Choir','Two Owls protect separate gates.',55,
 '0:2BO 3:3TO 10:1WW 16:3P 20:2E 26:1C 32:3G 39:2S 44:1D 50:3W 55:2R 61:1L 68:3C 72:2E',
 '4:25 4:33 20:10 42:22 59:31',1),
 stage(27,'Eclipse Bridge','Tanks cover the stingers. Race the open path.',56,
 '0:1RS 4:2P 8:3W 11:2BS 16:3E 22:1L 29:2O 35:3C 40:1G 46:2P 52:3EA 58:1W 63:2D 70:3L',
 '4:14 6:20 22:31 37:15 56:23'),
 stage(28,'Night Hunt','Chain the early pack or weaken the heavy push.',57,
 '0:3WWW 2:2C 8:1GO 15:3E 19:2W 24:1P 30:2D 35:3T 40:1L 45:2P 51:3RO 59:1E 64:2G 71:3W',
 '5:32 7:15 21:24 38:33 59:10',2),
 stage(29,'Dark Citadel','Break the shield line before reinforcements.',58,
 '0:2RA 4:1E 8:3W 12:2O 17:3C 22:1B 27:3S 32:2D 40:1R 45:3E 50:2G 55:1W 61:3PO 67:1C 73:2E',
 '4:20 4:11 20:35 37:23 57:14'),
 stage(30,'Shadow Chimera','Three heads alternate curse, frost and fire. Finish the center.',51,
 '0:1P 3:2W 8:3E 14:2O 21:1C 26:3L 31:2S 37:3W 43:1E 49:2R 55:3P 60:1B 66:2L 72:3C',
 '4:25 6:13 10:1590 17:3180 24:2090 52:1590 59:3180',0),
]
