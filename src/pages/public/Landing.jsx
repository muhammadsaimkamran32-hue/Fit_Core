import Navbar from '../../components/landing/Navbar';
import Hero from '../../components/landing/Hero';
import FeaturesGrid from '../../components/landing/FeaturesGrid';
import ServicesSection from '../../components/landing/ServicesSection';
import AppPreview from '../../components/landing/AppPreview';
import HowItWorks from '../../components/landing/HowItWorks';
import AboutSection from '../../components/landing/AboutSection';
import ContactForm from '../../components/landing/ContactForm';
import CtaBanner from '../../components/landing/CtaBanner';
import Footer from '../../components/landing/Footer';

export default function Landing() {
  document.title = 'FitTrack | Train Smarter. Track Everything.';
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <div className="chips" style={{ padding: '0 24px' }}>
          <span>Built with</span>
          {['MongoDB', 'Express.js', 'React.js', 'Node.js'].map((c) => <span className="chip" key={c}>{c}</span>)}
        </div>
        <FeaturesGrid />
        
        <ServicesSection />
        <AppPreview />
        <HowItWorks />
        <AboutSection />
        <ContactForm />
        <CtaBanner />
      </main>
      <Footer />
    </>
  );
}