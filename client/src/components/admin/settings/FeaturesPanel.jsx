import { motion } from 'framer-motion';
import { Bot, Dumbbell, ScanLine, Sparkles } from 'lucide-react';
import SettingsSection, { ResetLink } from '../SettingsSection';
import SwitchRow from './SwitchRow';

const META = {
  aiCoach: [Bot, 'Chat assistant that answers questions and logs workouts and meals for users.'],
  aiFoodScanner: [ScanLine, 'Photo-based food recognition on the Nutrition page.'],
  aiWorkoutScanner: [Dumbbell, 'Camera-based exercise and rep detection.'],
};

export default function FeaturesPanel({ draft, setSection, onReset, data }) {
  const keys = Object.keys(draft.features);
  const on = keys.filter((k) => draft.features[k]).length;
  return (
    <SettingsSection icon={Sparkles} title="Feature switches" description="Turn AI features off instantly if something goes wrong or costs spike. Enforced on the server, so nobody can bypass it." action={<ResetLink onClick={() => onReset('features')} />}>
      <div className="stack" style={{ gap: 10 }}>
        {keys.map((k) => {
          const [Icon, text] = META[k] || [Sparkles, ''];
          const enabled = draft.features[k];
          return <SwitchRow key={k} icon={Icon} title={data.featureLabels[k] || k} description={enabled ? text : 'Off. Users get a clear message when they try to use it.'} checked={enabled} onChange={(v) => setSection('features', { [k]: v })} />;
        })}
      </div>
      <div className="ss-meter" aria-label={`${on} of ${keys.length} features on`}>
        <motion.i initial={false} animate={{ width: `${(on / keys.length) * 100}%` }} transition={{ type: 'spring', stiffness: 160, damping: 22 }} />
      </div>
      <small className="dim" style={{ display: 'block', marginTop: 8 }}>{on} of {keys.length} features are on</small>
    </SettingsSection>
  );
}