/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BakeryProvider, useBakery } from './context/BakeryContext';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { DailySpecials } from './components/DailySpecials';
import { Testimonials } from './components/Testimonials';
import { FAQs } from './components/FAQs';
import { CustomCakeBuilder } from './components/CustomCakeBuilder';
import { SpecialtyWeddings } from './components/SpecialtyWeddings';
import { MenuBooklet } from './components/MenuBooklet';
import { GalleryShowcase } from './components/GalleryShowcase';
import { OrderTracker } from './components/OrderTracker';
import { LoyaltyTracker } from './components/LoyaltyTracker';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { Footer } from './components/Footer';
import { AdminDashboard } from './components/AdminDashboard';

const MainContent: React.FC = () => {
  const { activeTab } = useBakery();

  if (activeTab === 'admin') {
    return (
      <main className="min-h-screen">
        <AdminDashboard />
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col justify-between">
      <div>
        <Navbar />

        {activeTab === 'catalog' && (
          <>
            <Hero />
            <DailySpecials />
            <Testimonials />
            <FAQs />
          </>
        )}

        {activeTab === 'custom_builder' && <CustomCakeBuilder />}

        {activeTab === 'weddings' && <SpecialtyWeddings />}

        {activeTab === 'booklet' && <MenuBooklet />}

        {activeTab === 'gallery' && <GalleryShowcase />}

        {activeTab === 'tracker' && <OrderTracker />}

        {activeTab === 'loyalty' && <LoyaltyTracker />}
      </div>

      <Footer />

      {/* Overlays */}
      <CartDrawer />
      <CheckoutModal />
    </main>
  );
};

export default function App() {
  return (
    <BakeryProvider>
      <MainContent />
    </BakeryProvider>
  );
}
