import RoomEditor from '../components/RoomEditor';
import { useApt } from './hooks';
import { t } from '../lib/i18n';

export default function RenterRooms({ apt }) {
  const upd = useApt(apt.id);
  return <RoomEditor mode="renter" title={t('Rooms and items')} back={`renter/${apt.id}`} rooms={apt.rooms} updRooms={(fn) => upd((a) => fn(a.rooms))} locked={!!apt.moveIn?.sentAt} />;
}
