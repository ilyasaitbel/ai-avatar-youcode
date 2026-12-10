import { useCallback, useEffect, useState } from 'react'
import * as api from '../services/api'
import { useAuth } from '../context/AuthContext'

/**
 * Page de gestion des documents.
 *
 * - tout utilisateur connecté voit la liste de son entreprise ;
 * - seul un administrateur peut importer ou supprimer.
 */
export default function DocumentsPage() {
  const { isAdmin } = useAuth()
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [uploading, setUploading] = useState(false)

  const refresh = useCallback(async () => {
    setError('')
    try {
      setDocuments(await api.listDocuments())
    } catch (apiError) {
      setError(apiError.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  async function handleUpload(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setError('')
    setNotice('')
    setUploading(true)
    try {
      const result = await api.uploadDocument(file)
      setNotice(result.message)
      await refresh()
    } catch (apiError) {
      setError(apiError.message)
    } finally {
      setUploading(false)
      event.target.value = '' // permet de réimporter le même fichier
    }
  }

  async function handleDelete(document) {
    const confirmed = window.confirm(`Supprimer « ${document.filename} » de l'index ?`)
    if (!confirmed) return

    setError('')
    setNotice('')
    try {
      await api.deleteDocument(document.id)
      setNotice(`« ${document.filename} » supprimé.`)
      await refresh()
    } catch (apiError) {
      setError(apiError.message)
    }
  }

  return (
    <section className="card">
      <div className="card__header">
        <div>
          <h1 className="card__title">Documents</h1>
          <p className="card__hint">
            Les fichiers indexés ici sont les seules sources utilisées par l'assistant.
          </p>
        </div>

        {isAdmin && (
          <label className="button button--primary" style={{ cursor: 'pointer' }}>
            {uploading ? 'Indexation…' : 'Importer un document'}
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleUpload}
              disabled={uploading}
              className="sr-only"
            />
          </label>
        )}
      </div>

      {notice && <p className="success">{notice}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="card__hint">Chargement…</p>
      ) : documents.length === 0 ? (
        <p className="card__hint">
          Aucun document pour le moment.
          {isAdmin ? ' Importez un PDF, un DOCX ou un fichier texte.' : ''}
        </p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Fichier</th>
              <th scope="col">Morceaux</th>
              <th scope="col">Taille</th>
              <th scope="col">Ajouté le</th>
              {isAdmin && <th scope="col">Action</th>}
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.id}>
                <td>{document.filename}</td>
                <td>{document.chunk_count}</td>
                <td>{Math.round(document.size_bytes / 1024)} Ko</td>
                <td>{new Date(document.created_at).toLocaleDateString('fr-FR')}</td>
                {isAdmin && (
                  <td>
                    <button
                      type="button"
                      className="button button--danger"
                      onClick={() => handleDelete(document)}
                    >
                      Supprimer
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
