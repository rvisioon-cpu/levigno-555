

interface LogoLoaderProps {
  className?: string;
}

const LogoLoader = ({ className = "fixed inset-0 z-50 bg-black flex items-center justify-center" }: LogoLoaderProps) => {
  return (
    <div className={className}>
        <div className="relative">
             {/* Glow Effect */}
             <div className="absolute inset-0 bg-brand-orange/20 blur-xl rounded-full animate-pulse" />
             
             {/* Logo */}
             <img 
                src="/identity/livigno-logo-negative.png"
                alt="Cargando Livigno 555"
                className="w-48 h-16 object-contain relative z-10 animate-pulse"
            />
        </div>
    </div>
  );
};

export default LogoLoader;
