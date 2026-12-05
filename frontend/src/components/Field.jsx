export default function Field({label,name,form,as:Tag='input',children,...rest}){
const message=form.touched[name]?form.errors[name]:'';
return <><label>{label}<Tag {...form.bind(name)} {...rest}>{children}</Tag></label>{message?<p id={`${name}-error`} className="field-error">{message}</p>:null}</>;
}
