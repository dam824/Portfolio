import AdminScreen from './AdminScreen'
import Stats from './Stats'
import { example } from './example'

export default function Dashboard({ searchParams }) {
  return <AdminScreen searchParams={searchParams}>
    {demo => <Stats demo={demo ? example() : null}/>}
  </AdminScreen>
}
