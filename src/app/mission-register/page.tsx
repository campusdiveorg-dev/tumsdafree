import type { Metadata } from 'next';
import { getActiveFormFields, getCurrentMission } from '@/lib/missionForm';
import MissionRegisterClient from './MissionRegisterClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Mission Registration | TUMSDA Church',
  description:
    'Register for the upcoming TUMSDA Church Mission. Quick mobile-friendly registration for accommodation, door-to-door grouping, and logistics.',
  openGraph: {
    title: 'TUMSDA Church — Mission Registration Form',
    description:
      'Register for the upcoming TUMSDA Church Mission! Fill in your details for grouping, logistics, and T-shirt sizing.',
    type: 'website',
    url: 'https://tumsdachurch.org/mission-register',
  },
};

export default async function MissionRegisterPage() {
  const [fields, currentMission] = await Promise.all([
    getActiveFormFields(),
    getCurrentMission(),
  ]);
  return <MissionRegisterClient initialFields={fields} currentMission={currentMission} />;
}
