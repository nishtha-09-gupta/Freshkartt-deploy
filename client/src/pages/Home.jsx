import React from 'react'
import MainBanner from '../components/MainBanner'
import Categories from '../components/Categories'
import BestSeller from '../components/BestSeller'
import BottomBanner from '../components/BottomBanner'
import NewsLetter from '../components/NewsLetter'
import HomeCoupons from '../components/HomeCoupons'
import RestockPromo from '../components/RestockPromo'

const Home = () => {
  return (
    <div className='mt-10'>
      <MainBanner />
      <Categories />
      <HomeCoupons />
      <BestSeller />
      <RestockPromo />
      <BottomBanner/>
      <NewsLetter />
    </div>
  )
}

export default Home
