import type { Metadata } from 'next'
import GameHeader from '@/components/tappyard/GameHeader'
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold'
import { GAME_CONTENT_DATA } from '@/data/gameContent'
import Wildhatch from '@/game/wildhatch/Wildhatch'

const title='WILDHATCH – Free Monster Evolution Battle Game'
const description='Play WILDHATCH online for free. Catch enemy attacks to hatch permanent hybrids, defend three lanes and defeat five bosses across 30 fantasy stages.'
const url=GAME_CONTENT_DATA.wildhatch.canonicalUrl
const images=['https://tappyard.com/games/wildhatch/thumb.webp']
export const metadata:Metadata={
 title,description,alternates:{canonical:url},
 openGraph:{title,description,url,images},twitter:{card:'summary_large_image',title,description,images}
}
export default function Page(){
 return <div className="bg-slate-950 text-white">
  <GameHeader gameId="wildhatch" title="WILDHATCH" category="Arcade"/>
  <Wildhatch/>
  <GameContentBelowFold data={GAME_CONTENT_DATA.wildhatch}/>
 </div>
}
