import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  type SortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CardAvatar, CardFace } from '../components/CardFace';
import { IconButton } from '../components/IconButton';
import { ArrowDownIcon, ArrowUpIcon, GripIcon, StarFilledIcon } from '../components/icons';
import { useT } from '../i18n';
import type { Card } from '../model/types';
import { lastDigits, reorderGroup, splitFavorites } from '../state/selectors';
import { fillTemplate } from '../lib/template';
import { reorderCards, useCards } from '../state/store';
import styles from './Home.module.css';
import reorder from './ReorderView.module.css';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

interface ItemProps {
  card: Card;
  index: number;
  total: number;
  blockUp?: boolean;
  blockDown?: boolean;
  onMove: (from: number, to: number) => void;
  reducedMotion: boolean;
}

type SortableApi = ReturnType<typeof useSortable>;

interface ControlsProps extends Omit<ItemProps, 'reducedMotion'> {
  attributes: SortableApi['attributes'];
  listeners: SortableApi['listeners'];
  setActivatorNodeRef: SortableApi['setActivatorNodeRef'];
}

function Controls({
  card,
  index,
  total,
  blockUp,
  blockDown,
  onMove,
  attributes,
  listeners,
  setActivatorNodeRef,
}: ControlsProps) {
  const t = useT();
  return (
    <div className={reorder.controls}>
      <IconButton
        label={fillTemplate(t.home.moveUp, { name: card.name })}
        disabled={index === 0 || blockUp}
        onClick={() => onMove(index, index - 1)}
      >
        <ArrowUpIcon size={22} />
      </IconButton>
      <IconButton
        label={fillTemplate(t.home.moveDown, { name: card.name })}
        disabled={index === total - 1 || blockDown}
        onClick={() => onMove(index, index + 1)}
      >
        <ArrowDownIcon size={22} />
      </IconButton>
      <button
        type="button"
        ref={setActivatorNodeRef}
        className={reorder.handle}
        aria-label={fillTemplate(t.home.dragHandle, { name: card.name })}
        {...attributes}
        {...listeners}
      >
        <GripIcon size={22} />
      </button>
    </div>
  );
}

function SortableTile({ reducedMotion, ...props }: ItemProps) {
  const { card } = props;
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging: dragging,
  } = useSortable({ id: card.id, transition: reducedMotion ? null : undefined });
  const style: CSSProperties = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={dragging ? `${reorder.tileSlot} ${reorder.dragging}` : reorder.tileSlot}
    >
      <CardFace color={card.color} coverImageId={card.coverImageId} className={styles.tile}>
        <span className={styles.tileStar}>
          <StarFilledIcon size={14} />
        </span>
        <span className={styles.tileName}>{card.name}</span>
        <small className={styles.tileDigits}>•••• {lastDigits(card)}</small>
      </CardFace>
      <Controls
        {...props}
        attributes={attributes}
        listeners={listeners}
        setActivatorNodeRef={setActivatorNodeRef}
      />
    </div>
  );
}

function SortableRow({ reducedMotion, ...props }: ItemProps) {
  const { card } = props;
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging: dragging,
  } = useSortable({ id: card.id, transition: reducedMotion ? null : undefined });
  const style: CSSProperties = { transform: CSS.Transform.toString(transform), transition };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={dragging ? `${styles.item} ${reorder.dragging}` : styles.item}
    >
      <div className={reorder.rowMain}>
        <CardAvatar name={card.name} color={card.color} coverImageId={card.coverImageId} />
        <span className={styles.itemText}>
          <span className={styles.itemName}>{card.name}</span>
          <small className={styles.itemDigits}>•••• {lastDigits(card)}</small>
        </span>
      </div>
      <Controls
        {...props}
        attributes={attributes}
        listeners={listeners}
        setActivatorNodeRef={setActivatorNodeRef}
      />
    </li>
  );
}

interface GroupProps {
  cards: Card[];
  strategy: SortingStrategy;
  as: 'div' | 'ul';
  className?: string;
  onMove: (from: number, to: number) => void;
  children: (card: Card, index: number) => ReactNode;
}

function SortableGroup({ cards, strategy, as: Tag, className, onMove, children }: GroupProps) {
  const t = useT();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = useMemo(() => cards.map((card) => card.id), [cards]);

  const describe = (id: string | number, overId?: string | number) => {
    const card = cards.find((c) => c.id === id);
    const position = ids.indexOf(String(overId ?? id)) + 1;
    return { name: card?.name ?? '', position, total: ids.length };
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => fillTemplate(t.home.dragStart, describe(active.id)),
    onDragOver: ({ active, over }) =>
      over ? fillTemplate(t.home.dragOver, describe(active.id, over.id)) : undefined,
    onDragEnd: ({ active, over }) => fillTemplate(t.home.dragEnd, describe(active.id, over?.id)),
    onDragCancel: ({ active }) => fillTemplate(t.home.dragCancel, describe(active.id)),
  };

  function handleDragEnd({ active, over }: DragEndEvent): void {
    if (!over) return;
    onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: t.home.dragInstructions },
      }}
    >
      <SortableContext items={ids} strategy={strategy}>
        <Tag className={className}>{cards.map(children)}</Tag>
      </SortableContext>
    </DndContext>
  );
}

export default function ReorderView() {
  const t = useT();
  const cards = useCards();
  const { tiles, rest } = useMemo(() => splitFavorites(cards), [cards]);
  const reducedMotion = usePrefersReducedMotion();
  const [status, setStatus] = useState('');

  function move(group: Card[]) {
    return (from: number, to: number): void => {
      const changed = reorderGroup(
        cards,
        group.map((card) => card.id),
        from,
        to,
      );
      if (changed.length === 0) return;
      setStatus(
        fillTemplate(t.home.moved, {
          name: group[from]?.name ?? '',
          position: to + 1,
          total: group.length,
        }),
      );
      void reorderCards(changed);
    };
  }

  const renderTile = (onMove: ItemProps['onMove']) =>
    function tile(card: Card, index: number) {
      return (
        <SortableTile
          key={card.id}
          card={card}
          index={index}
          total={tiles.length}
          onMove={onMove}
          reducedMotion={reducedMotion}
        />
      );
    };
  const renderRow = (onMove: ItemProps['onMove']) =>
    function row(card: Card, index: number) {
      return (
        <SortableRow
          key={card.id}
          card={card}
          index={index}
          total={rest.length}
          blockUp={!card.favorite && rest[index - 1]?.favorite === true}
          blockDown={card.favorite && rest[index + 1]?.favorite === false}
          onMove={onMove}
          reducedMotion={reducedMotion}
        />
      );
    };

  const moveTile = move(tiles);
  const moveRow = move(rest);

  return (
    <div className={styles.content}>
      {tiles.length > 0 && (
        <section aria-labelledby="favorites-title">
          <h2 id="favorites-title" className={styles.sec}>
            {t.home.favorites}
          </h2>
          <SortableGroup
            cards={tiles}
            strategy={rectSortingStrategy}
            as="div"
            className={styles.grid}
            onMove={moveTile}
          >
            {renderTile(moveTile)}
          </SortableGroup>
        </section>
      )}
      {rest.length > 0 && (
        <section aria-labelledby="all-title">
          <div className={styles.secRow}>
            <h2 id="all-title" className={styles.sec}>
              {t.home.allCards}
            </h2>
          </div>
          <SortableGroup
            cards={rest}
            strategy={verticalListSortingStrategy}
            as="ul"
            className={styles.list}
            onMove={moveRow}
          >
            {renderRow(moveRow)}
          </SortableGroup>
        </section>
      )}
      <div className={reorder.live} role="status" aria-live="polite">
        {status}
      </div>
    </div>
  );
}
