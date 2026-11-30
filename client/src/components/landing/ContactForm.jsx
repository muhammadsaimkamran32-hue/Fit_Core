import { useState } from 'react';
import { Mail, Phone, MapPin, Send } from 'lucide-react';
import Button from '../ui/Button';
import FormField from '../ui/FormField';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Textarea from '../ui/Textarea';
import { useToast } from '../../context/ToastContext';
import { sendContact } from '../../services/supportService';
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_ADDRESS } from '../../config/env';
import { isEmail } from '../../utils/validators';

const empty = { name: '', email: '', topic: 'General Support', message: '' };

export default function ContactForm() {
  const toast = useToast();
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Please enter your name';
    if (!isEmail(f.email)) er.email = 'Enter a valid email';
    if (f.message.trim().length < 10) er.message = 'Message must be at least 10 characters';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await sendContact(f);
      toast.success('Message sent. We will get back to you soon.');
      setF(empty);
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="contact" className="l-sec l-two">
      <div className="stack" style={{ gap: 16 }}>
        <span className="eyebrow">Contact</span>
        <h2 className="l-big">Questions? Let's talk</h2>
        <p className="muted" style={{ lineHeight: 1.7 }}>Need help, found an issue or have an idea to share? Send us a message and the FitTrack team will get back to you.</p>
        {[[Mail, SUPPORT_EMAIL], [Phone, SUPPORT_PHONE], [MapPin, SUPPORT_ADDRESS]].map(([Icon, t]) => (
          <div className="row" key={t}><div className="f-ic"><Icon size={18} /></div><span>{t}</span></div>
        ))}
      </div>
      <form className="card stack" onSubmit={submit} noValidate>
        <div className="form-grid">
          <FormField label="Full Name" htmlFor="c-name" error={errors.name}><Input id="c-name" placeholder="Alex Morgan" value={f.name} onChange={set('name')} invalid={errors.name} /></FormField>
          <FormField label="Email" htmlFor="c-email" error={errors.email}><Input id="c-email" type="email" placeholder="alex@email.com" value={f.email} onChange={set('email')} invalid={errors.email} /></FormField>
        </div>
        <FormField label="Topic" htmlFor="c-topic">
          <Select id="c-topic" value={f.topic} onChange={set('topic')}>
            <option>General Support</option><option>Report an Issue</option><option>Feature Idea</option><option>Account Help</option>
          </Select>
        </FormField>
        <FormField label="Message" htmlFor="c-msg" error={errors.message}><Textarea id="c-msg" placeholder="How can we help?" value={f.message} onChange={set('message')} invalid={errors.message} /></FormField>
        <Button type="submit" loading={busy} icon={Send} block>Send Message</Button>
      </form>
    </section>
  );
}