
function LeftSidebar({ activeView, onViewChange }) {
  const isMain = activeView === 'main'
  const isCalendar = activeView === 'calendar'
  const isProgress = activeView === 'progress'
                                                       
  const isProfile = activeView === 'profile'

  return (
    <aside className="app-navigation fixed inset-x-0 bottom-0 z-40 flex items-center justify-around bg-newton-surface border-t border-newton-border sm:inset-x-auto sm:left-0 sm:top-0 sm:w-16 sm:flex-col sm:justify-start sm:py-4 sm:border-t-0 sm:border-r">
      {                                   }
      <button
        onClick={() => onViewChange('main')}
        className={`relative flex items-center justify-center w-12 h-12 rounded-lg transition-colors ${
          isMain ? 'text-newton-text' : 'text-newton-muted hover:text-newton-text hover:bg-newton-charcoal'
        }`}
        title="Days / Tasks"
        aria-label="Days / Tasks"
      >
        {isMain && (
          <span className="absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-newton-text sm:bottom-auto sm:left-0 sm:top-1/2 sm:h-6 sm:w-0.5 sm:translate-x-0 sm:-translate-y-1/2 sm:rounded-none sm:rounded-r" />
        )}
        {                                                     }
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
          />
        </svg>
      </button>

      {                   }
      <button
        onClick={() => onViewChange('calendar')}
        className={`relative sm:mt-2 flex h-12 w-12 items-center justify-center rounded-lg transition-colors ${
          isCalendar ? 'text-newton-text' : 'text-newton-muted hover:bg-newton-charcoal hover:text-newton-text'
        }`}
        title="Calendar"
        aria-label="Calendar"
      >
        {isCalendar && (
          <span className="absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-newton-text sm:bottom-auto sm:left-0 sm:top-1/2 sm:h-6 sm:w-0.5 sm:translate-x-0 sm:-translate-y-1/2 sm:rounded-none sm:rounded-r" />
        )}
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 3v3m12-3v3M4.5 9h15M5 5h14a1.5 1.5 0 011.5 1.5v13A1.5 1.5 0 0119 21H5a1.5 1.5 0 01-1.5-1.5v-13A1.5 1.5 0 015 5z" />
          <path strokeLinecap="round" strokeWidth={1.5} d="M7.5 13h2m2.5 0h2m2.5 0h.5M7.5 17h2m2.5 0h2" />
        </svg>
      </button>

      {                   }
      <button
        onClick={() => onViewChange('progress')}
        className={`relative flex items-center justify-center w-12 h-12 rounded-lg sm:mt-2 transition-colors ${
          isProgress ? 'text-newton-text' : 'text-newton-muted hover:text-newton-text hover:bg-newton-charcoal'
        }`}
        title="Progress"
        aria-label="Progress"
      >
        {isProgress && (
          <span className="absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-newton-text sm:bottom-auto sm:left-0 sm:top-1/2 sm:h-6 sm:w-0.5 sm:translate-x-0 sm:-translate-y-1/2 sm:rounded-none sm:rounded-r" />
        )}
        {                           }
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      </button>

      {                                       
             
                                                   
                                                                                                               
                                                                                                                  
           
                              
                                   
       
                           
                                                                                                                                                                                                                                      
          
                                                                                       
                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       
              
               
        }
      <button
        onClick={() => onViewChange('profile')}
        className={`relative flex h-12 w-12 items-center justify-center rounded-lg transition-colors sm:mt-auto ${
          isProfile ? 'text-newton-text' : 'text-newton-muted hover:text-newton-text hover:bg-newton-charcoal'
        }`}
        title="Profile"
        aria-label="Profile"
        aria-current={isProfile ? 'page' : undefined}
      >
        {isProfile && <span className="absolute bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full bg-newton-text sm:bottom-auto sm:left-0 sm:top-1/2 sm:h-6 sm:w-0.5 sm:translate-x-0 sm:-translate-y-1/2 sm:rounded-none sm:rounded-r" />}
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="8" r="3.5" strokeWidth={1.5} />
          <path d="M5 21v-2a7 7 0 0114 0v2" strokeWidth={1.5} strokeLinecap="round" />
        </svg>
      </button>
    </aside>
  )
}

export default LeftSidebar
