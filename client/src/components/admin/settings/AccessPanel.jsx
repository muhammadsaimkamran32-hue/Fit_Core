import { AnimatePresence, motion } from 'framer-motion';
import { UserPlus } from 'lucide-react';
import SettingsSection, { ResetLink } from '../SettingsSection';
import SwitchRow from './SwitchRow';
import FormField from '../../ui/FormField';
import Textarea from '../../ui/Textarea';

export default function AccessPanel({ draft, setSection, errors, onReset }) {
  const r = draft.registration;
  const set = (patch) => setSection('registration', patch);
  return (
    <SettingsSection icon={UserPlus} title="New sign-ups" description="Open or close account creation. Existing users are never affected." action={<ResetLink onClick={() => onReset('registration')} />}>
      <SwitchRow icon={UserPlus} title="Allow new sign-ups" description={r.open ? 'Anyone can create an account.' : 'Sign-up is closed. People who try see the message below.'} checked={r.open} onChange={(v) => set({ open: v })} />
      <AnimatePresence initial={false}>
        {!r.open && (
          <motion.div key="msg" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
            <div style={{ paddingTop: 16 }}>
              <FormField label="Message shown when someone tries to sign up" htmlFor="r-msg" error={errors['registration.message']} hint={`${r.message.length}/200`}>
                <Textarea id="r-msg" rows={2} maxLength={200} value={r.message} onChange={(e) => set({ message: e.target.value })} invalid={errors['registration.message']} />
              </FormField>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </SettingsSection>
  );
}