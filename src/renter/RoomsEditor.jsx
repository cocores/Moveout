import RoomEditor from '../components/RoomEditor';
import { useApt } from './hooks';

export default function RenterRooms({ apt }) {
  const upd = useApt(apt.id);
  return <RoomEditor mode="renter" title="Rooms and items" back={`renter/${apt.id}`} rooms={apt.rooms} updRooms={(fn) => upd((a) => fn(a.rooms))} locked={!!apt.moveIn?.sentAt} />;
}
