
import type { FormEvent } from 'react'

type ProfilePanelProps = {
  diet: string
  setDiet: (value: string) => void
  city: string
  setCity: (value: string) => void
  budget: string
  setBudget: (value: string) => void
  allergens: string[]
  toggleAllergen: (allergen: string) => void
  profileLoading: boolean
  token: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

const allergenOptions = [
  { value: 'dairy', label: 'Dairy', icon: '🥛' },
  { value: 'gluten', label: 'Gluten', icon: '🌾' },
  { value: 'soy', label: 'Soy', icon: '🫘' },
  { value: 'peanut', label: 'Peanuts', icon: '🥜' },
  { value: 'tree_nut', label: 'Tree nuts', icon: '🌰' },
  { value: 'egg', label: 'Egg', icon: '🥚' },
  { value: 'shellfish', label: 'Shellfish', icon: '🦐' },
]

export default function ProfilePanel({
  diet,
  setDiet,
  city,
  setCity,
  budget,
  setBudget,
  allergens,
  toggleAllergen,
  profileLoading,
  token,
  onSubmit,
}: ProfilePanelProps) {
  return (
    <aside className="profile-panel" id="profile">
      <div className="panel-heading">
        <div className="profile-heading-copy">
          <span className="panel-icon" aria-hidden="true">✳</span>
          <div>
            <h3>Your food profile</h3>
            <p className="profile-intro">A few details help Genie find food that fits you.</p>
          </div>
        </div>
        <span className="small-label">PERSONALIZE</span>
      </div>

      <form onSubmit={onSubmit}>
        <div className="profile-field">
          <label htmlFor="diet">Food preference</label>
          <select
            id="diet"
            value={diet}
            onChange={(event) => setDiet(event.target.value)}
          >
            <option value="veg">Vegetarian</option>
            <option value="jain">Jain</option>
            <option value="eggetarian">Eggetarian</option>
            <option value="nonveg">Non-vegetarian</option>
          </select>
        </div>

        <div className="profile-field">
          <label htmlFor="city">Your city</label>
          <input
            id="city"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="e.g. Pune"
            autoComplete="address-level2"
            required
          />
        </div>

        <div className="profile-field">
          <label htmlFor="budget">Budget per order</label>
          <div className="budget-input-wrap">
            <span aria-hidden="true">₹</span>
            <input
              id="budget"
              type="number"
              min="1"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              placeholder="500"
              required
            />
          </div>
        </div>

        <fieldset className="allergen-fieldset">
          <legend>Ingredients to avoid</legend>
          <p className="allergen-help">Select any allergens or ingredients you need to avoid.</p>
          <div className="allergen-list">
            {allergenOptions.map((allergen) => {
              const selected = allergens.includes(allergen.value)
              return (
                <label className={`allergen-option${selected ? ' selected' : ''}`} key={allergen.value}>
                  <input
                    type="checkbox"
                    name="allergens"
                    value={allergen.value}
                    checked={selected}
                    onChange={() => toggleAllergen(allergen.value)}
                  />
                  <span className="allergen-chip-content">
                    <span className="allergen-emoji" aria-hidden="true">{allergen.icon}</span>
                    <span>{allergen.label}</span>
                    <span className="allergen-check" aria-hidden="true">✓</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <button
          className="primary-button profile-submit"
          type="submit"
          disabled={profileLoading}
        >
          {profileLoading
            ? token ? 'Saving preferences…' : 'Creating your profile…'
            : token ? 'Save my preferences' : 'Create my food profile'}
        </button>
      </form>

      <p className="privacy-note">
        <span aria-hidden="true">🔒</span> Your preferences are used to help filter unsuitable dishes. Always confirm ingredients with the restaurant.
      </p>
    </aside>
  )
}
