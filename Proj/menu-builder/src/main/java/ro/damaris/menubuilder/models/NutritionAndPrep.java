package ro.damaris.menubuilder.models;

import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class NutritionAndPrep extends BaseElement {

    private int calories;
    private int prepTimeMinutes;

    public NutritionAndPrep(int calories, int prepTimeMinutes) {
        this.calories = calories;
        this.prepTimeMinutes = prepTimeMinutes;
    }

    @Override
    public void print(String indent) {
        System.out.println(indent + "NutritionAndPrep: " + calories + " kcal, " + prepTimeMinutes + " min");
    }
}
