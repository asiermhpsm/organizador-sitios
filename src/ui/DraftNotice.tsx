import { useLiveQuery } from 'dexie-react-hooks'
import { deleteDraft, openDraft, readDrafts } from '../data/drafts'
import { draftTitle, type Draft, type OpenDraft } from '../domain/draft'
import { useAction } from './useAction'

interface DraftNoticeProps {
  /** Says which drafts are of interest here. */
  applies: (draft: Draft) => boolean
  onResume: (draft: OpenDraft) => void
}

/** Offers to continue the last form that was left without saving. */
export function DraftNotice({ applies, onResume }: DraftNoticeProps) {
  // If they cannot be read, the app works as if there were none.
  const drafts = useLiveQuery(() => readDrafts().catch(() => []))
  const { run, working, failure } = useAction()
  const draft = drafts?.find(applies)
  if (!draft) return undefined
  const title = draftTitle(draft)

  const resume = () => {
    void run(async () => { onResume(await openDraft(draft)) }, 'No se ha podido abrir. Inténtalo de nuevo.')
  }
  const discard = () => {
    if (!window.confirm(`¿Descartar «${title}»? Se perderá lo que escribiste.`)) return
    void run(() => deleteDraft(draft.id), 'No se ha podido descartar. Inténtalo de nuevo.')
  }

  return (
    <section className="draft-notice" aria-label="Te quedó a medias">
      <p>
        <strong>Te quedó a medias</strong>
        <span>{title}</span>
        {failure && <span role="alert">{failure}</span>}
      </p>
      <button type="button" disabled={working} onClick={discard}>Descartar</button>
      <button type="button" className="resume" disabled={working} onClick={resume}>Seguir</button>
    </section>
  )
}
