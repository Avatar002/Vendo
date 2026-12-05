export default function TrustBadge({trust}){
if(!trust)return null;
return <span className={`trust ${trust.badge.toLowerCase()}`}>{trust.badge}{trust.count?` · ${trust.average}/5 from ${trust.count}`:''}</span>;
}
