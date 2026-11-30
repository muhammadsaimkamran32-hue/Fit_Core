import { SlidersHorizontal } from 'lucide-react';
import SettingsSection, { ResetLink } from '../SettingsSection';
import FormField from '../../ui/FormField';
import Input from '../../ui/Input';

export default function GeneralPanel({ draft, setSection, errors, onReset }) {
  const g = draft.general;
  return (
    <SettingsSection icon={SlidersHorizontal} title="Identity" description="The name and contact shown on the maintenance page and across the app." action={<ResetLink onClick={() => onReset('general')} />}>
      <div className="form-grid">
        <FormField label="App name" htmlFor="g-name" error={errors['general.appName']}>
          <Input id="g-name" maxLength={30} value={g.appName} onChange={(e) => setSection('general', { appName: e.target.value })} invalid={errors['general.appName']} />
        </FormField>
        <FormField label="Support email" optional htmlFor="g-mail" error={errors['general.supportEmail']} hint="Shown as a Contact support button on the maintenance page">
          <Input id="g-mail" type="email" placeholder="support@yourdomain.com" value={g.supportEmail} onChange={(e) => setSection('general', { supportEmail: e.target.value })} invalid={errors['general.supportEmail']} />
        </FormField>
      </div>
    </SettingsSection>
  );
}