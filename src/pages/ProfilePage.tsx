import { useState } from 'react';
import { UserProfile } from '@/types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { User, MapPin, Briefcase, Euro, Pencil, Save, FileText, Settings, LogOut, Trash2 } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { toast } from 'sonner';

type ProfilePageProps = {
  userProfile: UserProfile;
  onUpdateProfile: (profile: UserProfile) => void;
};

export function ProfilePage({ userProfile, onUpdateProfile }: ProfilePageProps) {
  const [activeTab, setActiveTab] = useState<'data' | 'declarations' | 'settings'>('data');
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState(userProfile);
  const { t, language, setLanguage } = useLanguage();

  const handleSave = () => {
    onUpdateProfile(formData);
    setIsEditing(false);
    toast.success(t('profile.saved') || 'Profile updated successfully');
  };

  const handleCancel = () => {
    setFormData(userProfile);
    setIsEditing(false);
  };

  const countries = [
    { value: 'Germany', label: t('questionnaire.germany') },
    { value: 'Poland', label: t('questionnaire.poland') },
    { value: 'Czech Republic', label: t('questionnaire.czechRepublic') },
    { value: 'Netherlands', label: t('questionnaire.netherlands') },
    { value: 'France', label: t('questionnaire.france') },
    { value: 'Italy', label: t('questionnaire.italy') },
    { value: 'Spain', label: t('questionnaire.spain') },
    { value: 'Austria', label: t('questionnaire.austria') },
    { value: 'Belgium', label: t('questionnaire.belgium') },
    { value: 'Other EU Country', label: t('questionnaire.otherEU') },
  ];

  const incomeTypes = [
    { value: 'Employment Income', label: t('questionnaire.incomeEmployment') },
    { value: 'Self-Employment', label: t('questionnaire.incomeSelfEmployment') },
    { value: 'Freelance Work', label: t('questionnaire.incomeFreelance') },
    { value: 'Business Income', label: t('questionnaire.incomeBusiness') },
    { value: 'Mixed Income', label: t('questionnaire.incomeMixed') },
  ];

  const employmentStatuses = [
    { value: 'Full-time Employee', label: t('questionnaire.statusFullTime') },
    { value: 'Part-time Employee', label: t('questionnaire.statusPartTime') },
    { value: 'Self-employed', label: t('questionnaire.statusSelfEmployed') },
    { value: 'Freelancer', label: t('questionnaire.statusFreelancer') },
    { value: 'Contract Worker', label: t('questionnaire.statusContract') },
    { value: 'Unemployed', label: t('questionnaire.statusUnemployed') },
  ];

  const getTranslatedValue = (value: string, type: 'country' | 'income' | 'employment') => {
    if (!value) return t('profile.notSet');

    if (type === 'country') {
      const country = countries.find(c => c.value === value);
      return country ? country.label : value;
    } else if (type === 'income') {
      const income = incomeTypes.find(i => i.value === value);
      return income ? income.label : value;
    } else if (type === 'employment') {
      const status = employmentStatuses.find(s => s.value === value);
      return status ? status.label : value;
    }
    return value;
  };

  const declarations = [
    { id: '1', year: '2023', status: 'Draft', date: '2023-10-27', amount: '€45,000' },
    { id: '2', year: '2022', status: 'Submitted', date: '2023-04-15', amount: '€42,500' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">{t('profile.title')}</h1>
        <p className="text-muted-foreground">{t('profile.description')}</p>
      </div>

      <div className="grid md:grid-cols-4 gap-8">
        {/* Sidebar Navigation */}
        <Card className="col-span-1 h-fit p-4 space-y-2">
          <Button
            variant={activeTab === 'data' ? 'secondary' : 'ghost'}
            className="w-full justify-start"
            onClick={() => setActiveTab('data')}
          >
            <User className="w-4 h-4 mr-2" />
            {t('profile.myData') || 'My Data'}
          </Button>
          <Button
            variant={activeTab === 'declarations' ? 'secondary' : 'ghost'}
            className="w-full justify-start"
            onClick={() => setActiveTab('declarations')}
          >
            <FileText className="w-4 h-4 mr-2" />
            {t('profile.myDeclarations') || 'Declarations'}
          </Button>
          <Button
            variant={activeTab === 'settings' ? 'secondary' : 'ghost'}
            className="w-full justify-start"
            onClick={() => setActiveTab('settings')}
          >
            <Settings className="w-4 h-4 mr-2" />
            {t('profile.settings') || 'Settings'}
          </Button>
        </Card>

        {/* Main Content Area */}
        <div className="col-span-3">
          {activeTab === 'data' && (
            <Card className="p-8 bg-card border border-border">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-foreground">{t('profile.personalInfo')}</h2>
                    <p className="text-sm text-muted-foreground">{t('profile.taxDetails')}</p>
                  </div>
                </div>
                {!isEditing && (
                  <Button onClick={() => setIsEditing(true)} variant="outline" size="sm">
                    <Pencil className="w-4 h-4 mr-2" />
                    {t('profile.edit')}
                  </Button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="country">{t('profile.country')}</Label>
                      <Select value={formData.country} onValueChange={(val) => setFormData({ ...formData, country: val })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {countries.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="income">{t('profile.incomeType')}</Label>
                      <Select value={formData.incomeType} onValueChange={(val) => setFormData({ ...formData, incomeType: val })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {incomeTypes.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="employment">{t('profile.employmentStatus')}</Label>
                      <Select value={formData.employmentStatus} onValueChange={(val) => setFormData({ ...formData, employmentStatus: val })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {employmentStatuses.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="annual-income">{t('profile.annualIncome')}</Label>
                      <Input
                        type="number"
                        value={formData.annualIncome}
                        onChange={(e) => setFormData({ ...formData, annualIncome: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end space-x-3 pt-4">
                    <Button variant="ghost" onClick={handleCancel}>{t('profile.cancel')}</Button>
                    <Button onClick={handleSave}><Save className="w-4 h-4 mr-2" />{t('profile.saveChanges')}</Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <p className="text-sm text-muted-foreground flex items-center mb-1"><MapPin className="w-3 h-3 mr-1" />{t('profile.country')}</p>
                      <p className="font-medium">{getTranslatedValue(userProfile.country, 'country')}</p>
                    </div>
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <p className="text-sm text-muted-foreground flex items-center mb-1"><Euro className="w-3 h-3 mr-1" />{t('profile.incomeType')}</p>
                      <p className="font-medium">{getTranslatedValue(userProfile.incomeType, 'income')}</p>
                    </div>
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <p className="text-sm text-muted-foreground flex items-center mb-1"><Briefcase className="w-3 h-3 mr-1" />{t('profile.employmentStatus')}</p>
                      <p className="font-medium">{getTranslatedValue(userProfile.employmentStatus, 'employment')}</p>
                    </div>
                    <div className="p-4 bg-muted/50 rounded-lg">
                      <p className="text-sm text-muted-foreground flex items-center mb-1"><Euro className="w-3 h-3 mr-1" />{t('profile.annualIncome')}</p>
                      <p className="font-medium">€{parseInt(userProfile.annualIncome || '0').toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}

          {activeTab === 'declarations' && (
            <Card className="p-8 bg-card border border-border">
              <h2 className="text-xl font-semibold mb-6 flex items-center">
                <FileText className="w-5 h-5 mr-2 text-primary" />
                {t('profile.myDeclarations') || 'My Declarations'}
              </h2>
              <div className="space-y-4">
                {declarations.map((decl) => (
                  <div key={decl.id} className="flex items-center justify-between p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors">
                    <div>
                      <h3 className="font-medium">Tax Declaration {decl.year}</h3>
                      <p className="text-sm text-muted-foreground">Updated: {decl.date}</p>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-2 py-1 rounded-full text-xs ${decl.status === 'Submitted' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                        {decl.status}
                      </span>
                      <p className="text-sm font-medium mt-1">{decl.amount}</p>
                    </div>
                  </div>
                ))}
                <Button variant="outline" className="w-full mt-4">
                  + Start New Declaration
                </Button>
              </div>
            </Card>
          )}

          {activeTab === 'settings' && (
            <Card className="p-8 bg-card border border-border">
              <h2 className="text-xl font-semibold mb-6 flex items-center">
                <Settings className="w-5 h-5 mr-2 text-primary" />
                {t('profile.settings') || 'Settings'}
              </h2>

              <div className="space-y-6">
                <div className="space-y-2">
                  <Label>Language</Label>
                  <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="uk">Українська</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="de">Deutsch</SelectItem>
                      <SelectItem value="nl">Nederlands</SelectItem>
                      <SelectItem value="pl">Polski</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-4 border-t border-border">
                  <h3 className="font-medium mb-4 text-destructive">Danger Zone</h3>
                  <div className="flex space-x-4">
                    <Button variant="outline" className="text-destructive border-destructive/20 hover:bg-destructive/10">
                      <LogOut className="w-4 h-4 mr-2" />
                      Sign Out
                    </Button>
                    <Button variant="destructive">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete Account
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
