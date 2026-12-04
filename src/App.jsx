import { useState } from 'react'
import { TaskProvider } from './context/TaskContext'
                                        
                                                                     
import { DayInsightsProvider } from './context/DayInsightsContext'
import LeftSidebar from './components/LeftSidebar'
import HorizonMainView from './components/HorizonMainView'
import CalendarPanel from './components/CalendarPanel'
import ChangeLog from './components/ChangeLog'
                                                               
import ProfilePanel from './components/ProfilePanel'

function App() {
  const [activeView, setActiveView] = useState('main')

  return (
    <TaskProvider>
      {                                                  }
        <DayInsightsProvider>
        <LeftSidebar activeView={activeView} onViewChange={setActiveView} />

        {                                                                                    }
        <div className="app-shell flex min-h-0 overflow-hidden sm:pl-16">
          {activeView === 'main' && <HorizonMainView />}
          {activeView === 'profile' && <ProfilePanel />}

          {activeView === 'calendar' && (
            <div className="flex min-w-0 flex-1 overflow-hidden" style={{ animation: 'slideInLeft 0.25s ease-out forwards' }}>
              <CalendarPanel />
            </div>
          )}

          {                                                               }
          {activeView === 'progress' && (
            <div
              className="flex-1 flex overflow-hidden"
              style={{ animation: 'slideInLeft 0.25s ease-out forwards' }}
            >
              <ChangeLog fullView />
            </div>
          )}

          {                          }
          {                        
                                            
                
                                                                    
                                                                          
             
                                  
                  
               }
        </div>
        </DayInsightsProvider>
      {                            }
    </TaskProvider>
  )
}

export default App
