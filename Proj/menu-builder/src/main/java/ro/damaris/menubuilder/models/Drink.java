package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.NoArgsConstructor;

@Entity
@NoArgsConstructor
public class Drink extends MenuSection {

    public Drink(String name) {
        super(name);
    }
}
