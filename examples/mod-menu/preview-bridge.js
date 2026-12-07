if (!window.Nova) {window.Nova={uiScale:function(){return 1},state:function(){return JSON.stringify({status:'ready',running:true,error:'',
modules:[{key:'player_hitkill',label:'OneHitPvP',scope:'Dano letal em jogador',type:'toggle',value:1,requested:1,available:true,error:''},
{key:'pvp_observe',label:'PvP Observe',scope:'Le o dano remoto sem escrever',type:'toggle',value:0,requested:0,available:true,error:''},
{key:'player_reach',label:'PlayerReach',scope:'Alcance de golpe em jogador',type:'toggle',value:1,requested:1,available:true,error:''},
{key:'noclip',label:'Noclip',scope:'Atravessa colisao',type:'toggle',value:0,requested:0,available:true,error:''},
{key:'auto_quest',label:'AutoQuest',scope:'Missoes com tags confirmadas',type:'toggle',value:1,requested:1,available:true,error:''},
{key:'fps',label:'Monitor',scope:'Contador de quadros',type:'toggle',value:1,requested:1,available:true,error:''}],
quest:{account:'Nova'},spawn_loop:{selected:-1,level:0,types:[{name:'Goblin'},{name:'Skeleton'}],status:'waiting',cycles:0,unconfirmed_cycles:0},
noclip_speed:3,boost_profile:2,game_fps_avg:60});},set:function(){return '{"ok":true}'},command:function(){return '{"ok":true}'},
tools:function(){},expanded:function(){},resize:function(){}};
window.Nova.__preview=true;}