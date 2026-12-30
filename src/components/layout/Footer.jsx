import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Phone, Mail, MapPin, ShieldCheck, Truck, RefreshCw, 
  Headphones, Facebook, Youtube, Linkedin, Twitter, ArrowRight 
} from 'lucide-react';
import Logo from '../common/Logo';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function Footer() {
  const { language } = useMarketplace();

  return (
    <footer className="bg-[#14213D] text-[#AEBBCB] border-t border-[#252D3A] font-sans select-none">
      {/* Value Proposition Highlights Banner */}
      <div className="border-b border-[#252D3A] bg-[#0E172B] py-8">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#14213D]/80 border border-[#252D3A]">
              <div className="w-11 h-11 rounded-xl bg-[#C5A46D]/15 text-[#C5A46D] flex items-center justify-center shrink-0 border border-[#C5A46D]/30">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-heading font-bold text-[#F3F5F8]">100% Genuine Guaranteed</h4>
                <p className="text-xs text-[#AEBBCB]/70 mt-0.5">Verified Bangladesh merchant inventory</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#14213D]/80 border border-[#252D3A]">
              <div className="w-11 h-11 rounded-xl bg-[#C92A2A]/15 text-[#C92A2A] flex items-center justify-center shrink-0 border border-[#C92A2A]/30">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-heading font-bold text-[#F3F5F8]">Nationwide 64 Districts</h4>
                <p className="text-xs text-[#AEBBCB]/70 mt-0.5">Fast courier & express bus terminal delivery</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#14213D]/80 border border-[#252D3A]">
              <div className="w-11 h-11 rounded-xl bg-[#C92A2A]/15 text-[#C92A2A] flex items-center justify-center shrink-0 border border-[#C92A2A]/30">
                <RefreshCw className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-heading font-bold text-[#F3F5F8]">Easy Fitment Return</h4>
                <p className="text-xs text-[#AEBBCB]/70 mt-0.5">7-day replacement for fitment issues</p>
              </div>
            </div>

            <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#14213D]/80 border border-[#252D3A]">
              <div className="w-11 h-11 rounded-xl bg-[#252D3A] text-[#AEBBCB] flex items-center justify-center shrink-0 border border-[#AEBBCB]/30">
                <Headphones className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-heading font-bold text-[#F3F5F8]">Automotive AI & Expert Help</h4>
                <p className="text-xs text-[#AEBBCB]/70 mt-0.5">Speak in Bangla/English for part lookup</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Logo light={true} size="lg" />
            <p className="text-sm text-[#AEBBCB]/80 leading-relaxed max-w-sm">
              PartsBondhu is Bangladesh’s specialized multi-vendor automotive spare parts discovery platform connecting vehicle owners, workshops, and farmers with verified merchants across Dhaka, Dholairkhal, Bangshal, and beyond.
            </p>

            <div className="space-y-2 pt-2 text-xs text-[#AEBBCB]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#C92A2A] shrink-0" />
                <span>Level 7, Motijheel C/A, Dhaka-1000, Bangladesh</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#C92A2A] shrink-0" />
                <span>+880 9612-PARTSB (+880 9612-727872)</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C92A2A] shrink-0" />
                <span>support@partsbondhu.com</span>
              </div>
            </div>

            {/* Social Icons */}
            <div className="flex items-center gap-3 pt-2">
              <a href="#" className="w-8 h-8 rounded-lg bg-[#252D3A] hover:bg-[#C92A2A] text-[#AEBBCB] hover:text-white flex items-center justify-center transition-colors">
                <Facebook className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-[#252D3A] hover:bg-[#C92A2A] text-[#AEBBCB] hover:text-white flex items-center justify-center transition-colors">
                <Youtube className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-[#252D3A] hover:bg-[#C92A2A] text-[#AEBBCB] hover:text-white flex items-center justify-center transition-colors">
                <Linkedin className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-[#252D3A] hover:bg-[#C92A2A] text-[#AEBBCB] hover:text-white flex items-center justify-center transition-colors">
                <Twitter className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-[#F3F5F8] text-sm uppercase tracking-wider">
              Marketplace
            </h4>
            <ul className="space-y-2 text-xs text-[#AEBBCB]/80">
              <li><Link to="/marketplace" className="hover:text-[#C92A2A] transition-colors">All Spare Parts</Link></li>
              <li><Link to="/categories" className="hover:text-[#C92A2A] transition-colors">Machine Classifications</Link></li>
              <li><Link to="/marketplace?condition=new" className="hover:text-[#C92A2A] transition-colors">Genuine OEM Parts</Link></li>
              <li><Link to="/marketplace?condition=used" className="hover:text-[#C92A2A] transition-colors">Reconditioned & Used</Link></li>
              <li><Link to="/rare-parts-request" className="hover:text-[#C92A2A] transition-colors">Rare Parts Sourcing</Link></li>
              <li><Link to="/ai-assistant" className="hover:text-[#C92A2A] transition-colors font-semibold text-[#F3F5F8]">Meku AI Mechanic</Link></li>
              <li><Link to="/shops" className="hover:text-[#C92A2A] transition-colors">Verified Shops Directory</Link></li>
            </ul>
          </div>

          {/* Machine Sectors */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-[#F3F5F8] text-sm uppercase tracking-wider">
              Machine Categories
            </h4>
            <ul className="space-y-2 text-xs text-[#AEBBCB]/80">
              <li><Link to="/marketplace?category=motorcycles" className="hover:text-[#C92A2A] transition-colors">Motorcycles & Scooters</Link></li>
              <li><Link to="/marketplace?category=cars" className="hover:text-[#C92A2A] transition-colors">Cars & Microbuses</Link></li>
              <li><Link to="/marketplace?category=tractors" className="hover:text-[#C92A2A] transition-colors">Tractors & Agricultural</Link></li>
              <li><Link to="/marketplace?category=power_tillers" className="hover:text-[#C92A2A] transition-colors">Power Tillers & Harvesters</Link></li>
              <li><Link to="/marketplace?category=industrial" className="hover:text-[#C92A2A] transition-colors">Industrial Generators</Link></li>
              <li><Link to="/marketplace?category=commercial" className="hover:text-[#C92A2A] transition-colors">Trucks, Pickups & Vans</Link></li>
            </ul>
          </div>

          {/* Seller & Customer Portals */}
          <div className="space-y-3">
            <h4 className="font-heading font-bold text-[#F3F5F8] text-sm uppercase tracking-wider">
              Dashboards & Hubs
            </h4>
            <ul className="space-y-2 text-xs text-[#AEBBCB]/80">
              <li><Link to="/customer-dashboard" className="hover:text-[#C92A2A] transition-colors">Buyer Account</Link></li>
              <li><Link to="/merchant-dashboard" className="hover:text-[#C92A2A] transition-colors">Merchant Portal</Link></li>
              <li><Link to="/seller-dashboard" className="hover:text-[#C92A2A] transition-colors">Individual Seller Hub</Link></li>
              <li><Link to="/admin-dashboard" className="hover:text-[#C92A2A] transition-colors">Platform Admin Center</Link></li>
              <li><Link to="/register?role=merchant" className="hover:text-[#C92A2A] transition-colors font-semibold text-[#F3F5F8]">Become a Seller</Link></li>
              <li><Link to="/about" className="hover:text-[#C92A2A] transition-colors">About PartsBondhu</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal / Copyright */}
        <div className="pt-10 mt-10 border-t border-[#252D3A] flex flex-col sm:flex-row items-center justify-between text-xs text-[#AEBBCB]/70 gap-4">
          <p>© {new Date().getFullYear()} PartsBondhu Automotive Technologies Ltd. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link to="/fitment-warranty" className="hover:text-white transition-colors">Fitment Warranty Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
