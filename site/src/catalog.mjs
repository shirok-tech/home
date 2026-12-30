import videos from '../data/videos.json' with {type:'json'};
import articles from '../data/qiita.json' with {type:'json'};
import featured from './featured.json' with {type:'json'};

const dates=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
function classify(text){
 if(/netperf|iperf|qperf|ipsec|fastconnect|network|interconnect|vpn|vcn|ネットワーク|接続遅延|帯域幅/i.test(text))return ['Network','Network',3];
 if(/snowflake|aidp|ai data platform/i.test(text)&&!/エージェント|機械学習/.test(text))return ['Cloud','Data Cloud',1];
 if(/spatial|地理空間/i.test(text))return ['Database','Spatial',2];
 if(/\b(rag|llm|paf|genai|ai agent|ai vector|select ai|agent factory)\b|生成ai|エージェント|機械学習|ベクトル/i.test(text))return ['AI / RAG','AI Lab',0];
 if(/database|exadata|sql|mysql|autonomous|data ?guard|データベース|データ・ガード|dbcs/i.test(text))return ['Database','Database',0];
 if(/\b(oci|aws|azure|gcp)\b|cloud|クラウド/i.test(text))return ['Cloud','Cloud',3];
 if(/wsl|podman|docker|bash|python|windows|linux/i.test(text))return ['Tools','Tools',2];
 return ['Other','Tech Lab',3];
}
export const movies=videos.map(({id,title,published,article})=>({
 id,title,article,date:published?dates.format(new Date(published)).replaceAll('/','.'):null
}));
export const posts=articles.map(({id,title,tags,created_at})=>{
 const [category,label,art]=classify(title+' '+tags.join(' '));
 const date=dates.format(new Date(created_at)).replaceAll('/','.');
 const {video:manual,...style}=featured[id]||{};
 const videoIds=movies.filter(v=>v.article===id).map(v=>v.id);
 return {id,title,tags,date,category,art,label,videoIds,cap:'SHIROK TECH LAB',...style,url:'https://qiita.com/shirok/items/'+id};
});
