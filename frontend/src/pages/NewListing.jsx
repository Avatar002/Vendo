import {useEffect,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import ListingForm from '../components/ListingForm.jsx';
const empty={title:'',description:'',condition:'used',governorate:'',mode:'sell',price:'',currency:'EGP',category_id:'',trade_details:'',trade_value:''};
export default function NewListing(){
const {token}=useAuth(),nav=useNavigate();
const [files,setFiles]=useState([]),[error,setError]=useState(null),[created,setCreated]=useState(null);
const [previews,setPreviews]=useState([]);
useEffect(()=>{const urls=files.map(f=>URL.createObjectURL(f));setPreviews(urls);return()=>urls.forEach(URL.revokeObjectURL)},[files]);
const submit=async values=>{
setError(null);
try{
const listing=created||await api('/listings',{method:'POST',token,body:values});
setCreated(listing);
if(files.length){
const body=new FormData();
files.forEach(f=>body.append('images',f));
await api(`/listings/${listing.id}/images`,{method:'POST',token,form:body});
}
nav(`/listings/${listing.id}`);
}catch(err){setError(err.message)}
};
return <ListingForm title="Post a listing" initial={empty} submitLabel={created?'Retry image upload':'Publish listing'} onSubmit={submit} error={error?<>{error}{created?<> Your listing was saved: <Link to={`/listings/${created.id}`}>view it</Link>.</>:null}</>:null}>
<div className="image-upload"><div><strong>Product images</strong><p>JPEG, PNG or WebP · up to 5 images</p></div><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e=>setFiles([...e.target.files].slice(0,5))}/></div>
{previews.length?<div className="image-previews">{previews.map((src,i)=><img key={src} src={src} alt={`Upload preview ${i+1}`}/>)}</div>:null}</ListingForm>;
}
