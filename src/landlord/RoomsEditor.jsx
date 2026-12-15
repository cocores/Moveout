import RoomEditor from '../components/RoomEditor';
import { useStore } from '../lib/store';
import { useUnit } from './hooks';
import { t } from '../lib/i18n';

export default function LandlordRooms({ unit }) {
  const { state } = useStore();
  const upd = useUnit(unit.id);
  return (
    <RoomEditor
      mode="landlord"
      title={t('Rooms and items')}
      back={`landlord/${unit.id}`}
      rooms={unit.rooms}
      book={state.landlord.priceBook}
      updRooms={(fn) => upd((u) => fn(u.rooms))}
      locked={!!unit.moveInSignoff}
    />
  );
}
