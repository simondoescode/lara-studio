import {BatteryCharging,Bell,Bike,Bitcoin,BookOpen,Bot,Briefcase,CalendarDays,Camera,Car,Cat,ChartColumn,ChartLine,Clock,CloudSun,CodeXml,Coffee,Dices,Dog,Droplets,Dumbbell,Flower,Gamepad2,GraduationCap,HeartPulse,House,Image,Languages,Laugh,Leaf,ListChecks,Mail,MapPin,Moon,Music,Newspaper,Palette,PartyPopper,PiggyBank,Plane,Puzzle,Quote,Recycle,Rss,Server,ShoppingCart,StickyNote,Sun,Sunrise,Thermometer,TrainFront,Trophy,Tv,Users,Utensils,Wifi,Wind,Zap} from 'lucide-react';

/** A small set to pick from: [name, extra search words, drawing]. */
export const pluginIcons=[
    ['Calendar','date events agenda',CalendarDays],['Clock','time',Clock],['Weather','cloud sun forecast',CloudSun],['Sun','light day',Sun],['Sunrise','sunset',Sunrise],['Moon','night phase',Moon],
    ['Temperature','thermometer heat',Thermometer],['Wind','air',Wind],['Rain','water humidity',Droplets],['Home','house smart',House],['Energy','electricity power',Zap],['Battery','charging',BatteryCharging],['Wi-Fi','network',Wifi],
    ['Photo','image picture',Image],['Camera','snapshot',Camera],['Art','palette paint',Palette],['News','paper headlines',Newspaper],['Feed','rss blog',Rss],['Mail','email inbox',Mail],['Reminder','bell alert',Bell],
    ['To-do','list tasks checklist',ListChecks],['Note','sticky memo',StickyNote],['Quote','saying',Quote],['Book','reading',BookOpen],['Study','school education',GraduationCap],['Language','translate word',Languages],['Work','briefcase job',Briefcase],
    ['Bars','chart analytics',ChartColumn],['Trend','chart line stocks',ChartLine],['Savings','money finance bank',PiggyBank],['Crypto','bitcoin',Bitcoin],['Shopping','cart groceries',ShoppingCart],
    ['Train','rail transit travel',TrainFront],['Car','traffic drive',Car],['Bike','cycle',Bike],['Flight','plane travel',Plane],['Place','map pin location',MapPin],
    ['Fitness','gym exercise',Dumbbell],['Health','heart pulse',HeartPulse],['Sport','trophy league',Trophy],['Food','meal recipe',Utensils],['Coffee','drink',Coffee],
    ['Music','song',Music],['TV','show film',Tv],['Game','controller',Gamepad2],['Dice','random',Dices],['Joke','humour laugh comic',Laugh],['Party','birthday',PartyPopper],
    ['Family','people users',Users],['Cat','pet',Cat],['Dog','pet',Dog],['Plant','flower garden',Flower],['Nature','leaf environment',Leaf],['Bins','recycle rubbish',Recycle],
    ['Server','uptime status',Server],['Code','developer programming',CodeXml],['AI','robot bot',Bot],['Plugin','puzzle other',Puzzle],
];
/** The icon a new plugin gets when nobody picks one. */
export const starterIcons={blank:'Plugin',calendar:'Calendar',weather:'Weather',photo:'Photo',dashboard:'Bars',chart:'Trend',api:'Code'};
