package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.NoArgsConstructor;
import ro.damaris.menubuilder.visitors.MenuVisitor;

@Entity
@NoArgsConstructor
public class Drink extends MenuSection {

    public Drink(String name) {
        super(name);
    }

    @Override
    public void accept(MenuVisitor visitor) {
        visitor.visit(this);
    }
}
