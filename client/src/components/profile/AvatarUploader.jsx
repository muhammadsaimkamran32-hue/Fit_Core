import { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import { uploadAvatar, removeAvatar } from '../../services/profileService';
import { useToast } from '../../context/ToastContext';

export default function AvatarUploader({ user, onChange }) {
  const ref = useRef(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // same file dobara chunne par bhi change event aaye
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) return toast.error('Only PNG or JPG images are allowed.');
    if (file.size > 2 * 1024 * 1024) return toast.error('Image must be under 2 MB.');
    setBusy(true);
    try {
      const d = await uploadAvatar(file);
      onChange(d.user);
      toast.success('Photo updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const d = await removeAvatar();
      onChange(d.user);
      toast.success('Photo removed');
      setConfirm(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Avatar name={user.name} src={user.avatarUrl} size={112} />
      <input ref={ref} type="file" accept="image/png,image/jpeg" hidden onChange={pick} />
      <div className="stack" style={{ width: '100%', gap: 8, marginTop: 6 }}>
        <Button variant="secondary" icon={Upload} loading={busy} block onClick={() => ref.current.click()}>Upload New Photo</Button>
        {user.avatarUrl && <Button variant="ghost" icon={Trash2} block onClick={() => setConfirm(true)}>Remove Photo</Button>}
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={busy} danger title="Remove photo?" message="Your profile photo will be removed and replaced with your initials." confirmLabel="Remove" />
    </>
  );
}