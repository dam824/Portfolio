import AdminScreen from '../AdminScreen'
import Site from '../Site'

export default function EditSite({ searchParams }) {
  return <AdminScreen searchParams={searchParams}>
    {demo => <>
      <div className="bo-title"><div><h1>Site</h1><p>Modifie les textes de ton portfolio et vérifie le rendu avant publication.</p></div></div>
      <Site demo={demo} />
    </>}
  </AdminScreen>
}
