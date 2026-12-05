export default function Pager({page,pages,onChange}){
return <nav className="pager" aria-label="Pagination"><button disabled={page<=1} onClick={()=>onChange(page-1)}>Previous</button><span>Page {page} of {Math.max(1,pages)}</span><button disabled={page>=pages} onClick={()=>onChange(page+1)}>Next</button></nav>;
}
