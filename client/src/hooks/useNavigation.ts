import { useLocation, useNavigate } from 'react-router-dom';

export const useNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const scrollToSection = (sectionId: string) => {
    if (location.pathname === '/') {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate('/', { state: { scrollTo: sectionId } });
    }
  };

  const navigateToHome = (sectionId?: string) => {
    if (sectionId) {
      navigate('/', { state: { scrollTo: sectionId } });
    } else {
      navigate('/');
    }
  };

  return {
    scrollToSection,
    navigateToHome,
    currentPath: location.pathname
  };
};
