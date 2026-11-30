import { motion } from 'framer-motion';
import { CircleCheck, Eye, Info, Megaphone, OctagonAlert, TriangleAlert, X } from 'lucide-react';
import SettingsSection, { ResetLink } from '../SettingsSection';
import SwitchRow from './SwitchRow';
import FormField from '../../ui/FormField';
import Input from '../../ui/Input';
import { BannerBar } from '../../system/AnnouncementBanner';
import { fromLocalInput, toLocalInput } from '../../../utils/settingsUi';

const LEVELS = [['info', 'Info', Info], ['success', 'Success', CircleCheck], ['warning', 'Warning', TriangleAlert], ['danger', 'Urgent', OctagonAlert]];

export default function AnnouncementPanel({ draft, setSection, errors, onReset }) {
  const b = draft.banner;
  const set = (patch) => setSection('banner', patch);
  return (
    <>
      <SettingsSection icon={Megaphone} title="Site announcement" description="A slim banner at the top of the app for every signed-in user." action={<ResetLink onClick={() => onReset('banner')} />}>
        <SwitchRow icon={Megaphone} title="Show announcement" description={b.enabled ? 'Visible to users after you save.' : 'Hidden.'} checked={b.enabled} onChange={(v) => set({ enabled: v })} />
        <div className="stack" style={{ gap: 14, marginTop: 16 }}>
          <div className="field">
            <label>Style</label>
            <div className="ss-chip-row" role="radiogroup" aria-label="Banner style">
              {LEVELS.map(([key, label, Icon]) => (
                <motion.button whileTap={{ scale: 0.95 }} key={key} type="button" role="radio" aria-checked={b.level === key} className={`ss-chip ${b.level === key ? 'on' : ''}`} onClick={() => set({ level: key })}><Icon size={14} />{label}</motion.button>
              ))}
            </div>
          </div>
          <FormField label="Message" htmlFor="b-text" error={errors['banner.text']} hint={`${b.text.length}/200`}>
            <Input id="b-text" maxLength={200} placeholder="e.g. New: AI Coach can now plan your week" value={b.text} onChange={(e) => set({ text: e.target.value })} invalid={errors['banner.text']} />
          </FormField>
          <div className="form-grid">
            <FormField label="Link" optional htmlFor="b-link" error={errors['banner.link']} hint="/workouts or https://...">
              <Input id="b-link" value={b.link} onChange={(e) => set({ link: e.target.value })} invalid={errors['banner.link']} />
            </FormField>
            <FormField label="Link text" optional htmlFor="b-label">
              <Input id="b-label" maxLength={24} placeholder="Learn more" value={b.linkLabel} onChange={(e) => set({ linkLabel: e.target.value })} />
            </FormField>
            <FormField label="Hide automatically on" optional htmlFor="b-exp" error={errors['banner.expiresAt']}>
              <Input id="b-exp" type="datetime-local" value={toLocalInput(b.expiresAt)} onChange={(e) => set({ expiresAt: fromLocalInput(e.target.value) })} invalid={errors['banner.expiresAt']} />
            </FormField>
          </div>
          <SwitchRow icon={X} title="Let users dismiss it" description="They can close it for the current session." checked={b.dismissible} onChange={(v) => set({ dismissible: v })} />
        </div>
      </SettingsSection>

      <SettingsSection icon={Eye} title="Preview" description="How it looks at the top of the app." delay={0.08}>
        <div className="ss-browser">
          <div className="ss-browser-bar"><i /><i /><i /></div>
          <div className="ss-browser-body">
            <BannerBar preview item={{ level: b.level, text: b.text || 'Your announcement will appear here', link: b.link, linkLabel: b.linkLabel, dismissible: b.dismissible }} onDismiss={() => {}} />
            <div className="ghost" style={{ width: '40%' }} /><div className="ghost" style={{ width: '70%' }} /><div className="ghost" style={{ width: '55%' }} />
          </div>
        </div>
      </SettingsSection>
    </>
  );
}